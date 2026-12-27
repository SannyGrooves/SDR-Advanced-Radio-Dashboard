# Phase 8 report: Satellites and radio astronomy

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Predict passes, correct Doppler shift, decode satellites and support simple radio astronomy.

- [Passes of satellites](../missingfeatures.md#sat-passes)
- [Doppler correction](../missingfeatures.md#sat-doppler)
- [Pictures from Meteor-M (LRPT)](../missingfeatures.md#sat-meteor)
- [QO-100: beacon lock and drift correction](../missingfeatures.md#sat-qo100)
- [Map of orbits, polar plot](../missingfeatures.md#sat-map)
- [Telemetry of small satellites (AX.25, AX100, CCSDS, AO-40)](../missingfeatures.md#sat-data)
- [Measuring the hydrogen line](../missingfeatures.md#sat-hydrogen)
- [Voyager and other deep space probes, moon planning](../missingfeatures.md#sat-deep)
- [Time signals DCF77, WWVB, MSF, HI-Line](../missingfeatures.md#time-signals)

## Test plan

Works with a stored orbit file without the internet. Old orbit data is labelled with its age.

| Feature | Test |
| --- | --- |
| Passes of satellites | The passes of a day match a reference program within 30 seconds |
| Doppler correction | The frequency follows a calculated pass within 50 Hz at 437 MHz |
| Pictures from Meteor-M (LRPT) | A recorded pass gives a picture |
| QO-100: beacon lock and drift correction | With an offset set, the display shows 10489 MHz, and a drifting test beacon stays within 10 Hz |
| Map of orbits, polar plot | The position matches the calculated one within 1 degree |
| Telemetry of small satellites (AX.25, AX100, CCSDS, AO-40) | A generated frame of each type is read |
| Measuring the hydrogen line | A weak bump in generated noise becomes visible after averaging |
| Voyager and other deep space probes, moon planning | Rise and set times match a reference within a minute, and the screen says that reception is not possible |
| Time signals DCF77, WWVB, MSF, HI-Line | A generated DCF77 minute gives the right date and time |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
