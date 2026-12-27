# Phase 4 report: Text decoders

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Turn text modes and pictures into text and images.

- [RTTY](../missingfeatures.md#dec-rtty)
- [CW (Morse)](../missingfeatures.md#dec-cw)
- [PSK31 and PSK63](../missingfeatures.md#dec-psk)
- [NAVTEX and SITOR](../missingfeatures.md#dec-navtex)
- [WEFAX (weather charts)](../missingfeatures.md#dec-wefax)
- [CW skimmer and RTTY skimmer for the whole window](../missingfeatures.md#skimmer)
- [SSTV and KG-SSTV](../missingfeatures.md#dec-sstv)
- [Olivia, Contestia, Feld-Hell, MFSK16, DominoEX, THOR](../missingfeatures.md#dec-olivia)
- [2G ALE, ARDOP, STANAG 4285, MIL-STD-188-110](../missingfeatures.md#dec-hf)

## Test plan

Each decoder gets generated signals with noise, frequency error and fading, and pure noise that must give no text.

| Feature | Test |
| --- | --- |
| RTTY | A generated message at 10 dB SNR is read without errors |
| CW (Morse) | Text at 12, 20 and 30 words per minute is read with less than 2 % errors at 10 dB SNR |
| PSK31 and PSK63 | A generated message is read without errors, also 5 Hz off |
| NAVTEX and SITOR | A generated message with errors is corrected by the repeated characters |
| WEFAX (weather charts) | A generated test chart comes out straight and complete |
| CW skimmer and RTTY skimmer for the whole window | Twenty signals at once are read without drop-outs in the sound |
| SSTV and KG-SSTV | A generated picture in Martin and Scottie is recognisable, with the right mode |
| Olivia, Contestia, Feld-Hell, MFSK16, DominoEX, THOR | Each mode reads its own generated message |
| 2G ALE, ARDOP, STANAG 4285, MIL-STD-188-110 | ALE reads the call signs from a generated signal |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
