# Phase 9 report: External data, network and station

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Data from the internet, other devices in the house, and station equipment.

- [Space weather: solar flux, Kp, X-rays, solar wind, aurora](../missingfeatures.md#wx-data)
- [MUF, ionosondes and band outlook](../missingfeatures.md#wx-muf)
- [DX Cluster, Reverse Beacon Network, POTA and SOTA](../missingfeatures.md#spots)
- [Listening from a phone or second computer](../missingfeatures.md#lan)
- [rtl_tcp, SpyServer, KiwiSDR, WebSDR and other network receivers](../missingfeatures.md#net-rx)
- [Station logo](../missingfeatures.md#rds-logo)
- [Reports from PSK Reporter and WSPRnet](../missingfeatures.md#weak-report)
- [Map with aircraft and ships](../missingfeatures.md#live-map)
- [Globe with day and night](../missingfeatures.md#wx-globe)
- [Network DMR (BrandMeister, TGIF, FreeDMR)](../missingfeatures.md#net-dmr)
- [Logbook, awards, ADIF, LoTW, eQSL and QRZ](../missingfeatures.md#logbook)
- [CAT, Hamlib, TCI, OmniRig](../missingfeatures.md#cat)
- [Rotor, amplifier, antenna tuner, relays, station console](../missingfeatures.md#station-console)
- [Airspy, HackRF, SDRplay and other receivers](../missingfeatures.md#other-sdr)

## Test plan

Every source can be switched off, and the app works fully offline. Nothing is sent without permission.

| Feature | Test |
| --- | --- |
| Space weather: solar flux, Kp, X-rays, solar wind, aurora | Values show their source and time. Old or missing data is shown as such |
| MUF, ionosondes and band outlook | The value matches the source, with place and time |
| DX Cluster, Reverse Beacon Network, POTA and SOTA | A spot appears in the spectrum and tunes when clicked |
| Listening from a phone or second computer | A second device plays the sound with less than 1 second of delay |
| rtl_tcp, SpyServer, KiwiSDR, WebSDR and other network receivers | The helper passes on an rtl_tcp test stream and tuning works |
| Station logo | A logo appears only when the PI code matches, and the app works without the list |
| Reports from PSK Reporter and WSPRnet | Reports are shown with their source, and nothing is sent without permission |
| Map with aircraft and ships | Works with a simple coastline in the app itself, without the internet |
| Globe with day and night | The day and night line is right within 1 degree on two test dates |
| Network DMR (BrandMeister, TGIF, FreeDMR) | Decide first whether this belongs in the project |
| Logbook, awards, ADIF, LoTW, eQSL and QRZ | An ADIF file comes out the same after import and export |
| CAT, Hamlib, TCI, OmniRig | A Hamlib test radio follows the frequency in the chosen direction |
| Rotor, amplifier, antenna tuner, relays, station console | A simulated rotor moves to the asked direction |
| Airspy, HackRF, SDRplay and other receivers | A helper passes on I/Q data of one other receiver |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
