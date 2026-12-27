# Phase 3 report: Recording, replay and workflow

**Status: not started**

Nothing of this phase has been built or tested. There are no results yet.

## Planned scope

Keep what was received: recording, going back with sound, planned work, and faster working.

- [Hearing the past 60 seconds](../missingfeatures.md#replay-audio)
- [Recording sound to WAV](../missingfeatures.md#rec-audio)
- [Recording I/Q to SigMF or WAV](../missingfeatures.md#rec-iq)
- [Tuning to a missed signal in the past](../missingfeatures.md#replay-iq)
- [Playing I/Q files](../missingfeatures.md#play-iq)
- [Recording by itself when the scanner stops](../missingfeatures.md#auto-record)
- [Scheduler](../missingfeatures.md#scheduler)
- [Free range scan with a hit table](../missingfeatures.md#range-scan)
- [More languages](../missingfeatures.md#languages)
- [Speeding up with GPU or NPU](../missingfeatures.md#gpu-npu)
- [Exporting one signal from the waterfall as a SigMF clip](../missingfeatures.md#iq-clip)
- [Voice scanner that stops only on speech](../missingfeatures.md#voice-scan)
- [SNR graph and tuning beeps](../missingfeatures.md#snr-graph)
- [View presets P1 to P3](../missingfeatures.md#presets-view)
- [Colour themes for the interface](../missingfeatures.md#themes)
- [Floating meters, VU meter and clock](../missingfeatures.md#meters)
- [Searching for a command with Ctrl+K](../missingfeatures.md#command-search)
- [Session card to share](../missingfeatures.md#session-card)
- [MIDI controllers](../missingfeatures.md#midi)
- [Memory of the last frequency for each band](../missingfeatures.md#band-stacks)
- [Locking the filter width](../missingfeatures.md#width-lock)
- [Memories in a file next to the server](../missingfeatures.md#mem-file)
- [Sleep timer](../missingfeatures.md#sleep-timer)
- [RTL-SDR with E4000, FC0012, FC0013 or FC2580](../missingfeatures.md#tuners-other)

## Test plan

Storage full, permission refused and a closed tab each give a clear message. Recording runs for 10 minutes without dropped samples.

| Feature | Test |
| --- | --- |
| Hearing the past 60 seconds | Going back 10 seconds plays the sound of that moment, and Live returns without a gap of more than 0.3 s |
| Recording sound to WAV | A recording of 60 seconds has the right length and tone, and opens in another program |
| Recording I/Q to SigMF or WAV | A file of 10 minutes at 2.048 MS/s has no missing samples, and its SigMF metadata is valid |
| Tuning to a missed signal in the past | A double click on an old signal plays it from the stored I/Q data |
| Playing I/Q files | A recorded file gives the same tone and picture as the live signal |
| Recording by itself when the scanner stops | Each stop gives one file with time and frequency in its name |
| Scheduler | A planned item tunes at the right minute, also when the tab is in the background |
| Free range scan with a hit table | A scan from 145 to 146 MHz lists every test signal with its level |
| More languages | English can be chosen, and the check on missing texts covers both languages |
| Speeding up with GPU or NPU | The FFT on WebGPU gives the same values as on the CPU, within 0.1 dB |
| Exporting one signal from the waterfall as a SigMF clip | The clip contains only the chosen time and frequencies |
| Voice scanner that stops only on speech | Stops on speech and skips noise and a steady carrier in a test set |
| SNR graph and tuning beeps | The graph shows the last 5 minutes, and the beeps go faster when the SNR rises |
| View presets P1 to P3 | Three sets can be stored and called up |
| Colour themes for the interface | Each theme passes the layout check and has readable contrast |
| Floating meters, VU meter and clock | A meter can be moved and comes back in the same place |
| Searching for a command with Ctrl+K | Every frequency, band and screen can be opened with the keyboard |
| Session card to share | The picture shows frequency, mode and waterfall, and nothing private |
| MIDI controllers | A knob of a MIDI mock tunes in the chosen step |
| Memory of the last frequency for each band | Returning to a band returns to the last frequency and mode |
| Locking the filter width | With the lock on, a change of mode keeps the width |
| Memories in a file next to the server | Memories can be exported and imported, and survive clearing the browser |
| Sleep timer | The sound stops after the chosen time |
| RTL-SDR with E4000, FC0012, FC0013 or FC2580 | A mock of the tuner gets the same commands as from librtlsdr, and a real one is tested |

Compatibility loop, as in phase 1: Loading in all four browsers; missing browser features give a message; all device commands stay the same as SOURCE; every control works or is disabled; the 10-minute run passes; no layout faults at 390, 768, 1280 and 1920 px.

## Needs hardware test

Every decoder or setting that passes with generated signals or the mock dongle has to be tried with a real RTL-SDR and an antenna before it counts as working.
