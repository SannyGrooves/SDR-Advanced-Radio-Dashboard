# Phase 6 report: Aviation, shipping, packet and sensors

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Read aircraft, ships, packets and sensors.

- [ADS-B and UAT](../missingfeatures.md#dec-adsb)
- [AIS](../missingfeatures.md#dec-ais)
- [APRS and AX.25, 1200 and 9600 baud](../missingfeatures.md#dec-aprs)
- [ACARS and VDL2](../missingfeatures.md#dec-acars)
- [DSC](../missingfeatures.md#dec-dsc)
- [Sensors at 433 and 868 MHz](../missingfeatures.md#dec-ism)
- [HFDL and SELCAL](../missingfeatures.md#dec-hfdl)
- [POCSAG](../missingfeatures.md#dec-pocsag)
- [LoRa, Meshtastic and MeshCore](../missingfeatures.md#dec-lora)
- [Weather balloons](../missingfeatures.md#dec-sonde)
- [VOR](../missingfeatures.md#dec-vor)

## Test plan

Checksums are tested with right and damaged frames. The sound goes on without drop-outs while decoding.

| Feature | Test |
| --- | --- |
| ADS-B and UAT | Recorded frames with a right checksum give the aircraft, height and position |
| AIS | Generated frames on both channels give the ship number and position |
| APRS and AX.25, 1200 and 9600 baud | A generated packet is read, and a packet with a wrong checksum is refused |
| ACARS and VDL2 | A generated ACARS message is read with a right checksum |
| DSC | A generated call gives the right numbers |
| Sensors at 433 and 868 MHz | Three common sensors are read from generated signals |
| HFDL and SELCAL | A generated message is read |
| POCSAG | A generated message is read. The screen explains the legal limit |
| LoRa, Meshtastic and MeshCore | A generated LoRa packet is read, and Meshtastic with an own key too |
| Weather balloons | A generated RS41 frame gives position and height |
| VOR | A generated signal gives the bearing within 2 degrees |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
