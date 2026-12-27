# Phase 2 report: FM and sound

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Better sound and the parts of FM that are missing: stereo and RDS.

- [FM stereo](../missingfeatures.md#fm-stereo)
- [RDS: station name, radio text, PI, PTY, traffic, alternative frequencies, RT+](../missingfeatures.md#fm-rds)
- [Exact tuning in SSB and CW with the R820T](../missingfeatures.md#ssb-offset)
- [SAM (synchronous AM)](../missingfeatures.md#mode-sam)
- [NR2, LogMMSE and other spectral noise reduction](../missingfeatures.md#nr2)
- [Equaliser, bass, treble, high-pass](../missingfeatures.md#equaliser)
- [DSB and ISB](../missingfeatures.md#mode-dsb-isb)
- [Raw I/Q as sound](../missingfeatures.md#mode-raw)
- [Noise reduction with a neural network](../missingfeatures.md#nr-ai)
- [Automatic fine tuning (AFC, SSB fine tuning)](../missingfeatures.md#afc)
- [Automatic mode for each band](../missingfeatures.md#auto-mode)

## Test plan

Every new filter or demodulator is measured with a generated signal in the simulator and through the mock dongle.

| Feature | Test |
| --- | --- |
| FM stereo | A test signal with a pilot and different tones left and right gives the right tone in each channel, with more than 25 dB separation |
| RDS: station name, radio text, PI, PTY, traffic, alternative frequencies, RT+ | A generated RDS signal gives the exact PS, RT, PI and PTY, and random noise gives no text |
| Exact tuning in SSB and CW with the R820T | The mock dongle at five frequencies gives tones within 3 Hz of the expected pitch |
| SAM (synchronous AM) | With selective fading in the test signal the distortion is lower than with AM |
| NR2, LogMMSE and other spectral noise reduction | A voice signal at 6 dB SNR gains at least 4 dB without drop-outs |
| Equaliser, bass, treble, high-pass | Each band changes a test tone by the chosen number of dB, within 1 dB |
| DSB and ISB | ISB gives the lower sideband left and the upper sideband right |
| Raw I/Q as sound | I and Q of a test tone appear left and right with 90 degrees between them |
| Noise reduction with a neural network | Runs in real time on a laptop with 4 cores, and the model has a licence that allows sharing |
| Automatic fine tuning (AFC, SSB fine tuning) | An FM signal that is 3 kHz off is centred within 2 seconds |
| Automatic mode for each band | A switch turns it on, and crossing a band edge picks the mode of the band plan |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
