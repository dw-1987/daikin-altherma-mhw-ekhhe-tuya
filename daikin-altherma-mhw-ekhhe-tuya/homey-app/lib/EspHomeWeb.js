'use strict';

const http = require('http');
const { EventEmitter } = require('events');

/**
 * Minimal client for the ESPHome web_server (REST + Server-Sent Events).
 * Emits 'state' ({ key, domain, value, raw }), 'connected', 'disconnected'.
 *
 * Entities are identified by a normalized key: the entity name or object id,
 * lower-cased with everything except a-z and 0-9 removed
 * ("Water boven" / "water_boven" -> "waterboven").
 */
class EspHomeWeb extends EventEmitter {

  constructor({ host, username, password, log }) {
    super();
    this.host = host;
    this.username = username || '';
    this.password = password || '';
    this.log = log || (() => {});
    this.entities = new Map(); // key -> { domain, objectId, name }
    this._req = null;
    this._stopped = true;
    this._retry = 0;
    this._retryTimer = null;
    this._watchdog = null;
  }

  static normalize(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  _authHeader() {
    if (!this.username && !this.password) return {};
    const token = Buffer.from(`${this.username}:${this.password}`).toString('base64');
    return { Authorization: `Basic ${token}` };
  }

  _hostParts() {
    const [hostname, port] = String(this.host).replace(/^https?:\/\//, '').replace(/\/.*$/, '').split(':');
    return { hostname, port: port ? Number(port) : 80 };
  }

  start() {
    this._stopped = false;
    this._connect();
  }

  stop() {
    this._stopped = true;
    clearTimeout(this._retryTimer);
    clearTimeout(this._watchdog);
    if (this._req) {
      this._req.destroy();
      this._req = null;
    }
  }

  _kickWatchdog() {
    // ESPHome sends a ping event about every 10 s; no data for 45 s = dead connection.
    clearTimeout(this._watchdog);
    this._watchdog = setTimeout(() => {
      this.log('No events for 45 s, reconnecting');
      if (this._req) this._req.destroy(new Error('watchdog'));
    }, 45000);
  }

  _scheduleReconnect() {
    if (this._stopped) return;
    clearTimeout(this._retryTimer);
    const delay = Math.min(60000, 2000 * 2 ** Math.min(this._retry, 5));
    this._retry += 1;
    this._retryTimer = setTimeout(() => this._connect(), delay);
  }

  _connect() {
    if (this._stopped) return;
    const { hostname, port } = this._hostParts();
    const req = http.request({
      hostname,
      port,
      path: '/events',
      method: 'GET',
      headers: { Accept: 'text/event-stream', ...this._authHeader() },
    }, (res) => {
      if (res.statusCode !== 200) {
        this.emit('disconnected', new Error(`HTTP ${res.statusCode}${res.statusCode === 401 ? ' (wrong username/password)' : ''}`));
        res.resume();
        req.destroy();
        return;
      }
      this._retry = 0;
      this.emit('connected');
      this._kickWatchdog();
      res.setEncoding('utf8');
      let buffer = '';
      res.on('data', (chunk) => {
        this._kickWatchdog();
        buffer += chunk;
        buffer = buffer.replace(/\r\n/g, '\n');
        let idx;
        while ((idx = buffer.indexOf('\n\n')) >= 0) {
          const block = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          this._handleBlock(block);
        }
      });
      res.on('end', () => req.destroy(new Error('stream ended')));
    });
    req.on('error', (err) => {
      clearTimeout(this._watchdog);
      if (this._req === req) this._req = null;
      this.emit('disconnected', err);
      this._scheduleReconnect();
    });
    req.on('close', () => {
      clearTimeout(this._watchdog);
      if (this._req === req) {
        this._req = null;
        this.emit('disconnected', new Error('connection closed'));
        this._scheduleReconnect();
      }
    });
    req.setTimeout(15000, () => {
      if (!this.entities.size) req.destroy(new Error('timeout'));
    });
    this._req = req;
    req.end();
  }

  _handleBlock(block) {
    let event = 'message';
    const dataLines = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
    }
    if (event !== 'state' || !dataLines.length) return;
    let data;
    try {
      data = JSON.parse(dataLines.join('\n'));
    } catch (err) {
      return;
    }
    this.handleState(data);
  }

  /** Parse one ESPHome state object (exposed for testing). */
  handleState(data) {
    if (!data || !data.id) return null;
    // id formats: "sensor-water_boven" (object id) and, newer, name_id "sensor/Water boven".
    const id = String(data.id);
    const sep = id.indexOf('-');
    const domain = sep > 0 ? id.slice(0, sep) : '';
    const objectId = sep > 0 ? id.slice(sep + 1) : id;
    let name = data.name || null;
    if (!name && typeof data.name_id === 'string' && data.name_id.includes('/')) {
      name = data.name_id.slice(data.name_id.indexOf('/') + 1);
    }
    const key = EspHomeWeb.normalize(name || objectId);
    this.entities.set(key, { domain, objectId, name });
    if (name) this.entities.set(EspHomeWeb.normalize(objectId), { domain, objectId, name });

    let { value } = data;
    if (domain === 'sensor' || domain === 'number') {
      value = Number(value);
      if (!Number.isFinite(value)) value = null;
    } else if (domain === 'binary_sensor' || domain === 'switch') {
      value = value === true || value === 'ON' || data.state === 'ON';
    } else if (domain === 'select' || domain === 'text_sensor') {
      value = data.value !== undefined ? data.value : data.state;
    }
    const out = { key, domain, value, raw: data };
    this.emit('state', out);
    return out;
  }

  _post(path) {
    const { hostname, port } = this._hostParts();
    return new Promise((resolve, reject) => {
      const req = http.request({
        hostname, port, path, method: 'POST', headers: { 'Content-Length': 0, ...this._authHeader() },
      }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
      req.setTimeout(8000, () => req.destroy(new Error('timeout')));
      req.end();
    });
  }

  async command(key, action, query = '') {
    const entity = this.entities.get(EspHomeWeb.normalize(key));
    if (!entity) throw new Error(`Entity "${key}" not (yet) known – is the boiler online?`);
    const qs = query ? `?${query}` : '';
    const candidates = [];
    if (entity.name) candidates.push(`/${entity.domain}/${encodeURIComponent(entity.name)}/${action}${qs}`);
    candidates.push(`/${entity.domain}/${entity.objectId}/${action}${qs}`);
    let last;
    for (const path of candidates) {
      last = await this._post(path);
      if (last >= 200 && last < 300) return;
      if (last === 401) throw new Error('Wrong username/password');
    }
    throw new Error(`Command failed (HTTP ${last})`);
  }

  setSwitch(key, on) { return this.command(key, on ? 'turn_on' : 'turn_off'); }

  setNumber(key, value) { return this.command(key, 'set', `value=${encodeURIComponent(value)}`); }

  setSelect(key, option) { return this.command(key, 'set', `option=${encodeURIComponent(option)}`); }

  pressButton(key) { return this.command(key, 'press'); }

}

module.exports = EspHomeWeb;
