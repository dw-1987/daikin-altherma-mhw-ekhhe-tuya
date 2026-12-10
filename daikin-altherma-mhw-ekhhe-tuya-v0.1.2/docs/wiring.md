# Wiring

## Where

The control board sits upright behind the front panel, directly behind the display
(remove the top cover and the front panel, see the Daikin manual, chapter 9).
CN22 is the **red 4-pin connector** labelled `5V GND RX TX` (WIFI), next to the
black CN23 display connector.

**Always unplug the unit before connecting anything.**

## Level shifter

A standard BSS138 bidirectional shifter. Rows when the text is upright:

```
top    (HV): HV4  HV3  GND  HV   HV2  HV1
bottom (LV): LV4  LV3  GND  LV   LV2  LV1
```

`HV` must go to **5 V**, `LV` to **3.3 V** – never the other way around.
Only channel 1 is used.

## M5StickC Plus2 (permanent install, powered from CN22)

All connections on the 8-pin header (`GND 5VOUT G26 G36/G25 G0 BAT 3V3 5VIN`).
The Grove port is not used (dupont plugs do not fit it).

| CN22 | Wire | Level shifter | M5StickC Plus2 |
|---|---|---|---|
| 1 · 5V | red | HV | **5V IN** (via a Wago / splice) |
| 2 · GND | black | GND (HV side) | – |
| 4 · TX | yellow | HV1 → LV1 | G36 (RX) |
| 3 · RX | green | – (direct) | G26 (TX) |
| – | orange | LV | 3V3 |
| – | brown | GND (LV side) | GND |

The red 5V wire from CN22 is split (e.g. a 3-way Wago) to the shifter `HV`
and to `5V IN` on the M5Stick. Do **not** connect `5V OUT`.

The M5StickC Plus2 must keep GPIO4 high to stay on (`power_hold` in the config).
The config switches it off when the battery drops below 3.85 V (boiler without
power), and it starts again automatically when 5 V returns.

## ESP32-C6 (handshake test and bench reading)

### Step 1 – handshake test (no level shifter)

| CN22 | ESP |
|---|---|
| 1 · 5V | – |
| 2 · GND | GND |
| 3 · RX | GPIO4 (TX) |
| 4 · TX | – |

### Step 2 – reading (with level shifter)

| CN22 | Level shifter | ESP |
|---|---|---|
| 1 · 5V | HV | – |
| 2 · GND | GND (HV side) | GND |
| 4 · TX | HV1 → LV1 | GPIO5 (RX) |
| 3 · RX | – (direct) | GPIO4 (TX) |
| – | LV | 3V3 |

Do not use the C6 pins marked TX/RX – those belong to the USB console.
