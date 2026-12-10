'use strict';

const Homey = require('homey');

class EkhheApp extends Homey.App {

  async onInit() {
    this.log('Daikin EKHHE boiler app started');
  }

}

module.exports = EkhheApp;
