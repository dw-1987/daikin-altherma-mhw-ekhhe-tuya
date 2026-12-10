# Daikin EKHHE (Altherma M HW) – local control via the CN22 Wi-Fi port

> **Status: working.** Reading and control via the Tuya MCU protocol on CN22
> confirmed on an EKHHE200PCV37 (December 2026).

The Daikin EKHHE domestic hot water heat pump (Altherma M HW, built by Ferroli)
has a connector **CN22** labelled *WIFI – 5V GND RX TX*. Daikin lists it as
"Wi-Fi card connection (not supplied)" or "not usable" and sells no card for it.

The Ferroli EGEA (the same unit under its own brand) ships with a Tuya Wi-Fi
module on that port (app: *EGEA Smart*). It turns out the Daikin firmware still
speaks the **Tuya MCU serial protocol** on CN22 and reports the **same Tuya
product ID as the Ferroli EGEA** (`ymvlwldw9f9alkee`). An ESP32 running ESPHome
can therefore act as the Wi-Fi module – fully local, no cloud, no app.

This is an alternative to the display-bus approach on CN23
([jcappaert/esphome-daikin-ekhhe](https://github.com/jcappaert/esphome-daikin-ekhhe)):
no tapping into the display cable, just a free plug-in port, using ESPHome's
built-in `tuya` component.

## Results

| Unit | CN22 handshake | Reading | Control |
|---|---|---|---|
| EKHHE200PCV37 | ✅ | ✅ all datapoints | ✅ on/off, set-point, mode, time band |

### Tested with

| Component | Version |
|---|---|
| Boiler | Daikin EKHHE200PCV37 (Tuya MCU reports `"v":"1.0.0"`) |
| ESPHome | 2026.7.3 (framework `esp-idf`); config also validates on 2026.11.2 |
| ESP board | M5StickC Plus2 (ESP32 rev 3.1); nanoESP32-C6 for the handshake test |
| Homey | Homey Self-Hosted Server 13.6.0 |
| Homey app | 0.1.2 (see [`homey-app/`](homey-app)) |

Please open an issue with your model and versions if you try it on another unit.

MCU product info reported by the unit:

```
Product: '{"p":"ymvlwldw9f9alkee","v":"1.0.0","m":0}'
Heartbeat reply: 55 AA 03 00 00 01 01 04   (protocol version 3)
```

## Datapoints

Confirmed on the EKHHE200PCV37 by changing settings on the display / installer
menu and watching the values.

| DP | Type | Meaning | Notes |
|---|---|---|---|
| 1 | bool | Power on/off | writable ✅ (standby on the display = off) |
| 2 | int | Hot water set-point (°C) | writable ✅ |
| 3 | int | Air inlet temperature (°C) | = probe **D** in the display probe menu |
| 4 | enum | Operating mode | `0` AUTO · `1` ECO · `2` BOOST · `3` HOLIDAY · `4` ELECTRIC · `5` FAN |
| 9 | bitmap | Fault code | 0 = no fault |
| 103 | int | Holiday days | follows the days set in HOLIDAY mode |
| 112 | bool | PV function enabled | follows installer parameter **P23** |
| 114 | bool | Off-peak function enabled | follows installer parameter **P24** |
| 116 | raw (6 bytes) | Time band | `enable, mode, start_h, start_m, end_h, end_m` – e.g. `01 01 02 00 03 00` = on, ECO, 02:00–03:00 (clock icon appears on the display) |
| 117 | int | Water temperature upper (°C) | = probe **B** |
| 118 | int | Water temperature lower (°C) | = probe **A** |
| 104, 106 | bool | unknown, always ON | writable, no visible effect – possibly capability flags |
| 110, 115 | bool | unknown, always OFF | writable, no visible effect |

Not reported via Tuya: silent mode, defrost probe (C), probes E–L,
compressor / heater state (use a power meter instead), DIG3 contact state.

Notes:
- With **P24 = 1** (off-peak) the mode button on the display is locked to ECO.
- The unit asks for local time (`LOCAL_TIME_QUERY`); add a `time:` source and
  `time_id` to the `tuya:` block.
- Holding **ON/OFF + "+"** for 5 s puts the unit in Wi-Fi pairing mode (icon
  blinks fast). Restart the ESP or power-cycle the unit to clear it.

## Hardware

- ESP32 – tested: **M5StickC Plus2** (permanent install), nanoESP32-C6 (handshake test)
- **3.3 V ↔ 5 V logic level shifter** (BSS138 type) for CN22 TX → ESP RX
- Dupont wires (female–female)

**CN22 pinout** (left to right, as printed on the board): `1 = 5V`, `2 = GND`, `3 = RX`, `4 = TX`.

See [docs/wiring.md](docs/wiring.md).

## Configs

| File | Board | Purpose |
|---|---|---|
| [`esphome/cn22-m5stickc-plus2.yaml`](esphome/cn22-m5stickc-plus2.yaml) | M5StickC Plus2 | **Full config**: reading, control, display, powered from CN22 |
| [`esphome/cn22-icon-test.yaml`](esphome/cn22-icon-test.yaml) | ESP32-C6 | Handshake test only (TX only, no level shifter) |
| [`esphome/cn22-tuya-read.yaml`](esphome/cn22-tuya-read.yaml) | ESP32-C6 | Read-only example (pins as in wiring step 2) |

Copy `esphome/secrets.example.yaml` to `secrets.yaml` and fill in your values.


## Homey app

[`homey-app/`](homey-app) contains a local Homey Pro / Self-Hosted app
(SDK 3, Homey ≥ 12.2) that shows the boiler as a **water heater** with
on/off, set-point, mode, upper/lower/air temperatures, fault state and flow cards
("mode changed", "upper water temperature below …", "set mode to …").

It talks to the ESPHome **web server** (Server-Sent Events + REST), so enable
`web_server` with `auth` in the ESPHome config. Install with:

```
cd homey-app
homey app install
```

## Safety

- Power the unit down (unplug) before opening it. The control board carries 230 V.
- Never feed the CN22 TX line directly into a 3.3 V ESP32 pin – use the level shifter.
- Powering the ESP from CN22 5V works on this unit, but the current capacity of
  that rail is unknown. Charge the M5Stick battery first (≈4.15 V) so it does not
  draw charging current from the boiler, and keep the display off.
- Opening the unit may affect your warranty. Use at your own risk.

## Credits

- [jcappaert/esphome-daikin-ekhhe](https://github.com/jcappaert/esphome-daikin-ekhhe) and
  [lorbetzki/Daikin-EKHHE](https://github.com/lorbetzki/Daikin-EKHHE) – CN23 display-bus work
- [make-all/tuya-local](https://github.com/make-all/tuya-local) – Ferroli EGEA datapoint profile (DP 1–4, 9, 117, 118)
- [raomin/ESPAltherma discussion #162](https://github.com/raomin/ESPAltherma/discussions/162)
