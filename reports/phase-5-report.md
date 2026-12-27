# Phase 5 report: Weak signals

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Decode FT8, FT4, WSPR and related modes and show where the stations are.

- [FT8 and FT4](../missingfeatures.md#weak-ft8)
- [WSPR](../missingfeatures.md#weak-wspr)
- [JS8](../missingfeatures.md#weak-js8)
- [MSK144, FST4, FST4W, Q65, PI4](../missingfeatures.md#weak-other)
- [Map or globe of received stations](../missingfeatures.md#weak-map)

## Test plan

Decoding ends before the next period starts. A wrong clock is noticed and reported.

| Feature | Test |
| --- | --- |
| FT8 and FT4 | A public or generated test recording gives the expected messages |
| WSPR | A generated signal at -25 dB gives the call sign, locator and power |
| JS8 | A generated message is read |
| MSK144, FST4, FST4W, Q65, PI4 | Each mode reads its own generated message |
| Map or globe of received stations | A locator appears at the right place |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
