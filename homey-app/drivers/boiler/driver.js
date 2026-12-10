'use strict';

const Homey = require('homey');
const EspHomeWeb = require('../../lib/EspHomeWeb');

class BoilerDriver extends Homey.Driver {

  async onInit() {
    this.homey.flow.getActionCard('set_boiler_mode')
      .registerRunListener(({ device, mode }) => device.setMode(mode));
    this.homey.flow.getActionCard('restart_esp')
      .registerRunListener(({ device }) => device.restartEsp());
    this.homey.flow.getConditionCard('boiler_mode_is')
      .registerRunListener(({ device, mode }) => device.getCapabilityValue('boiler_mode') === mode);
    this.homey.flow.getConditionCard('water_upper_below')
      .registerRunListener(({ device, temperature }) => {
        const t = device.getCapabilityValue('measure_temperature');
        return t !== null && t < temperature;
      });
  }

  async onPair(session) {
    session.setHandler('connect', async ({ host, username, password }) => {
      host = String(host || '').trim();
      if (!host) throw new Error(this.homey.__('pair.no_host'));
      const client = new EspHomeWeb({ host, username, password });
      const result = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          client.stop();
          reject(new Error(this.homey.__('pair.timeout')));
        }, 15000);
        client.on('state', ({ key }) => {
          if (key === 'waterboven') {
            clearTimeout(timer);
            client.stop();
            resolve(true);
          }
        });
        client.on('disconnected', (err) => {
          if (err && /401|password/.test(err.message)) {
            clearTimeout(timer);
            client.stop();
            reject(new Error(this.homey.__('pair.auth')));
          }
        });
        client.start();
      });
      if (!result) throw new Error(this.homey.__('pair.timeout'));
      return {
        name: 'Warmtepompboiler',
        data: { id: `ekhhe-${host}` },
        settings: { host, username: username || '', password: password || '' },
      };
    });
  }

}

module.exports = BoilerDriver;
