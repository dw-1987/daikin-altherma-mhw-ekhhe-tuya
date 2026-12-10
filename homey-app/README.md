# Daikin EKHHE Boiler – Homey app

Local Homey app for the Daikin Altherma M HW (EKHHE) heat pump water heater,
read and controlled through an ESPHome module on the CN22 Wi-Fi port
(see https://github.com/dw-1987/daikin-altherma-mhw-ekhhe-tuya).

The app talks to the ESPHome **web server** (Server-Sent Events for live values,
REST for commands). Enable `web_server` with `auth` in the ESPHome config.

Install: `homey app install` (Homey Pro / Self-Hosted, firmware ≥ 12.2).
