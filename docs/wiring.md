# Wiring

## Where

The control board sits upright behind the front panel, directly behind the display
(remove the top cover and the front panel, see the Daikin manual, chapter 9).
CN22 is the **red 4-pin connector** labelled `5V GND RX TX` (WIFI), next to the
blue 4-pin connector and the black CN23 display connector.

A reference photo of the board (by lorbetzki) is in
[lorbetzki/Daikin-EKHHE](https://github.com/lorbetzki/Daikin-EKHHE) (`pics/connect.jpg`).

## Step 1 – handshake test (no level shifter)

| CN22 | ESP |
|---|---|
| 1 · 5V | – |
| 2 · GND | GND |
| 3 · RX | GPIO4 (TX) |
| 4 · TX | – |

## Step 2 – reading (with level shifter)

| CN22 | Level shifter | ESP |
|---|---|---|
| 1 · 5V | HV | – |
| 2 · GND | GND (HV side) | GND |
| 4 · TX | HV1 → LV1 | GPIO5 (RX) |
| 3 · RX | – (direct) | GPIO4 (TX) |
| – | LV | 3V3 |

HV must go to 5 V and LV to 3.3 V – never the other way around.
