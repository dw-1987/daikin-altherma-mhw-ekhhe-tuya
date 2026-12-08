# Daikin EKHHE (Altherma M HW) – local control via the CN22 Wi-Fi port

> **Status: work in progress.** The Tuya handshake on CN22 is confirmed.
> Reading datapoints is being tested.

The Daikin EKHHE domestic hot water heat pump (Altherma M HW, built by Ferroli)
has a connector **CN22** labelled *WIFI – 5V GND RX TX*. The 2024 Daikin manual
lists it as "not usable" and Daikin sells no Wi-Fi card for it.

The Ferroli EGEA (the same unit under its own brand) ships with a Tuya Wi-Fi
module on that port. This project tests whether the Daikin firmware still
speaks the **Tuya MCU serial protocol** on CN22, so an ESP32 running ESPHome
can act as the Wi-Fi module – fully local, no cloud, no app.

This is an alternative to the display-bus approach on CN23
([jcappaert/esphome-daikin-ekhhe](https://github.com/jcappaert/esphome-daikin-ekhhe)):
no tapping into the display cable, just a free plug-in port.

## Results so far

| Unit | Firmware | CN22 Tuya handshake | Reading | Control |
|---|---|---|---|---|
| EKHHE200PCV37 | – | ✅ Wi-Fi icon reacts (blink / on / off) | ⏳ testing | ⏳ |

## Hardware

- ESP32 (tested: nanoESP32-C6; planned: M5StickC Plus2)
- 3.3 V ↔ 5 V logic level shifter (the CN22 TX level is not yet measured)
- Dupont wires (female–female)

**CN22 pinout** (from the 5V side): `1 = 5V`, `2 = GND`, `3 = RX`, `4 = TX`.

See [docs/wiring.md](docs/wiring.md).

## Steps

1. **Handshake test** – [`esphome/cn22-icon-test.yaml`](esphome/cn22-icon-test.yaml).
   Only GND + ESP TX → CN22 RX. Press the buttons in the ESPHome web UI and watch
   the Wi-Fi icon on the display.
2. **Read datapoints** – [`esphome/cn22-tuya-read.yaml`](esphome/cn22-tuya-read.yaml)
   (draft). Needs the level shifter.

## Expected datapoints (from the Ferroli EGEA LT profile in tuya-local)

| DP | Meaning |
|---|---|
| 1 | Power on/off |
| 2 | Target temperature (25–75 °C) |
| 3 | Temperature (probably upper probe) |
| 4 | Work mode: `eco`, `auto`, `boost`, `electric_heating` |
| 9 | Fault bitfield |
| 117 | Current water temperature |
| 118 | Lower water temperature |

Source: [make-all/tuya-local – ferroli_egea_waterheater.yaml](https://github.com/make-all/tuya-local).
**Not yet confirmed on the Daikin.**

## Safety

- Power the unit down (unplug) before opening it. The control board carries 230 V.
- Do not connect the CN22 5V pin to anything other than the level shifter's HV reference.
- Never feed the CN22 TX line directly into a 3.3 V ESP32 pin.
- Opening the unit may affect your warranty. Use at your own risk.

## Credits

- [jcappaert/esphome-daikin-ekhhe](https://github.com/jcappaert/esphome-daikin-ekhhe) and
  [lorbetzki/Daikin-EKHHE](https://github.com/lorbetzki/Daikin-EKHHE) – CN23 display-bus work
- [make-all/tuya-local](https://github.com/make-all/tuya-local) – Ferroli EGEA datapoint profile
- [raomin/ESPAltherma discussion #162](https://github.com/raomin/ESPAltherma/discussions/162)
