'use strict';

const Homey = require('homey');
const EspHomeWeb = require('../../lib/EspHomeWeb');

const MODES = ['AUTO', 'ECO', 'BOOST', 'VAKANTIE', 'ELEKTRISCH', 'VENTILATIE'];

// ESPHome entity (normalized name) -> Homey capability
const MAP = {
  waterboven: 'measure_temperature',
  wateronder: 'measure_temperature.lower',
  luchtinlaat: 'measure_temperature.air',
  setpoint: 'target_temperature',
  boileraan: 'onoff',
  modus: 'boiler_mode',
  storing: 'alarm_generic',
  storingscode: 'boiler_fault_code',
  daltarieffunctiep24: 'boiler_offpeak',
  pvfunctiep23: 'boiler_pv',
  vakantiedagen: 'boiler_holiday_days',
  wifisignaal: 'measure_signal_strength',
  accuspanning: 'measure_voltage',
};

class BoilerDevice extends Homey.Device {

  async onInit() {
    this.registerCapabilityListener('onoff', (value) => this.client.setSwitch('Boiler aan', value));
    this.registerCapabilityListener('target_temperature', (value) => this.client.setNumber('Setpoint', Math.round(value)));
    this.registerCapabilityListener('boiler_mode', (value) => this.client.setSelect('Modus', value));
    await this.setSettings({ app_version: this.homey.manifest.version }).catch(this.error);
    this._connect();
  }

  _connect() {
    if (this.client) {
      this.client.removeAllListeners();
      this.client.stop();
    }
    const { host, username, password } = this.getSettings();
    this.client = new EspHomeWeb({ host, username, password, log: (...a) => this.log(...a) });
    this.client.on('connected', () => {
      this.log('Connected to', host);
      if (this._unavailableTimer) {
        this.homey.clearTimeout(this._unavailableTimer);
        this._unavailableTimer = null;
      }
      this.setAvailable().catch(this.error);
    });
    this.client.on('disconnected', (err) => {
      const message = err ? err.message : '';
      this.log('Disconnected:', message);
      // Short Wi-Fi drops (e.g. roaming between access points) are normal:
      // only mark the device unavailable when it stays offline for 2 minutes.
      // A wrong password is reported immediately.
      if (/401|password/.test(message)) {
        this.setUnavailable(this.homey.__('device.unavailable', { error: message })).catch(this.error);
        return;
      }
      if (!this._unavailableTimer) {
        this._unavailableTimer = this.homey.setTimeout(() => {
          this._unavailableTimer = null;
          this.setUnavailable(this.homey.__('device.unavailable', { error: message })).catch(this.error);
        }, 120000);
      }
    });
    this.client.on('state', (s) => this._onState(s).catch(this.error));
    this.client.start();
  }

  async _onState({ key, value }) {
    if (key === 'configversie' || key === 'esphomeversie') {
      const setting = key === 'configversie' ? 'esp_version' : 'esphome_version';
      if (value && this.getSetting(setting) !== String(value)) {
        await this.setSettings({ [setting]: String(value) }).catch(this.error);
      }
      return;
    }
    const cap = MAP[key];
    if (!cap || value === null || value === undefined) return;
    if (!this.hasCapability(cap)) return;
    let v = value;
    if (cap === 'boiler_mode') {
      v = String(value).toUpperCase();
      if (!MODES.includes(v)) return;
      const old = this.getCapabilityValue(cap);
      if (old !== v) {
        await this.setCapabilityValue(cap, v);
        await this.homey.flow.getDeviceTriggerCard('boiler_mode_changed')
          .trigger(this, { mode: v }).catch(this.error);
      }
      return;
    }
    if (cap === 'measure_temperature' || cap === 'measure_temperature.lower') {
      const old = this.getCapabilityValue(cap);
      await this.setCapabilityValue(cap, v);
      if (cap === 'measure_temperature' && old !== null && old !== v) {
        await this.homey.flow.getDeviceTriggerCard('water_upper_changed')
          .trigger(this, { temperature: v }).catch(this.error);
      }
      return;
    }
    if (this.getCapabilityValue(cap) !== v) await this.setCapabilityValue(cap, v);
  }

  async setMode(mode) {
    await this.client.setSelect('Modus', mode);
  }

  async restartEsp() {
    await this.client.pressButton('Herstart M5Stick');
  }

  async onSettings({ changedKeys }) {
    if (changedKeys.some((k) => ['host', 'username', 'password'].includes(k))) {
      this.homey.setTimeout(() => this._connect(), 500);
    }
  }

  async onDeleted() {
    if (this.client) this.client.stop();
  }

  async onUninit() {
    if (this.client) this.client.stop();
  }

}

module.exports = BoilerDevice;
