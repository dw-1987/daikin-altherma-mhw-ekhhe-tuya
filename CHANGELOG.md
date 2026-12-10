# Changelog

## 0.1.2 – 2026-12-10
- Version info: ESPHome `project` version, "ESPHome-versie" and "Config-versie" sensors.
- Homey app shows app, ESP config and ESPHome version under device settings → Information.
- ESPHome web server auth set explicitly to `type: basic` (ESPHome 2027.1 changes the default to digest).

## 0.1.1 – 2026-12-10
- Homey app: short Wi-Fi drops no longer mark the device unavailable (2 min grace period).

## 0.1.0 – 2026-12-10
- Reading and control via the Tuya MCU protocol on CN22 confirmed on an EKHHE200PCV37.
- Datapoint map (DP 1–4, 9, 103, 112, 114, 116–118).
- ESPHome config for the M5StickC Plus2 (powered from CN22, display, auto shut-off).
- Homey app (water heater device, flow cards).

## 0.0.1 – 2026-12-08
- First handshake test on CN22 (Wi-Fi icon reacts to Tuya frames).
