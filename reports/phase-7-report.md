# Phase 7 report: Digital voice and digital broadcasting

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Digital voice and digital radio, starting with DAB+ and the open modes.

- [DAB+](../missingfeatures.md#bc-dab)
- [DMR](../missingfeatures.md#voice-dmr)
- [M17 and FreeDV](../missingfeatures.md#voice-open)
- [D-STAR, YSF, NXDN, P25, ProVoice](../missingfeatures.md#voice-other)
- [TETRA](../missingfeatures.md#voice-tetra)
- [DRM](../missingfeatures.md#bc-drm)
- [HD Radio, ISDB-Tsb, CDR](../missingfeatures.md#bc-hd)

## Test plan

Without the needed codec the button is disabled with the reason. Encrypted speech is never presented as working.

| Feature | Test |
| --- | --- |
| DAB+ | A generated or recorded block gives the station list, and one station plays for 5 minutes |
| DMR | A test signal gives colour code, slot and talk group. Speech only when the codec may be used |
| M17 and FreeDV | A generated signal gives the call sign and understandable speech |
| D-STAR, YSF, NXDN, P25, ProVoice | Headers and call signs are read from test signals |
| TETRA | Network data of an open test signal is read. Encrypted calls stay silent and are labelled |
| DRM | A test signal gives the station name and sound |
| HD Radio, ISDB-Tsb, CDR | A recorded signal gives the station name and sound |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
