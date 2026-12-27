# Development plan

The phases are in order. Each has a goal, features, dependencies, risks, completion criteria that can be tested, and compatibility checks. Feasibility A, B and C are explained in [missingfeatures.md](missingfeatures.md).

## Phase 1: the GUI

**Status:** built, waiting for a test with a real dongle ([report](reports/phase-1-report.md))

**Goal:** a new Dutch interface around the working radio code of SOURCE (`SannyGrooves/sdr-radio-dashboard`, `v3/`), for RTL-SDR over WebUSB and with a simulator.

**Features, in five parts:**

1. Shell: top bar, bands, rail with screens, phone and tablet layout, keyboard, dark theme.
2. Receiver: tuning, modes, filter, sound, spectrum, waterfall, S-meter, going back in the picture.
3. RTL-SDR panel: connection, sample rate, gain, PPM, bias tee, direct sampling, explanation of errors.
4. Presets, memories, station library, band plan and scanner.
5. Other screens: 3D spectrum and diagnosis work. RDS, text decoders, weak signals, satellites and space weather are laid out, offer tuning where that is useful, and are labelled as not available.

**Dependencies:** the code of SOURCE at the commit in [reference/README.md](reference/README.md), a browser with ES modules and Web Workers, Playwright for the checks.

**Risks:** the mock dongle is not proof that a real dongle works. Browsers differ in sound and layout. Chrome or Edge can change WebUSB.

**Completion criteria:**

- The app starts from a local web server and shows the simulator.
- `npm test` passes in Chromium, Firefox, WebKit and Edge, or a failure is an open bug with a disabled control.
- `npm run soak` passes: 10 minutes without growing memory, growing delay or interrupted sound.
- Every visible control works or is labelled "Nog niet beschikbaar".
- The steps under "Needs hardware test" in the phase 1 report are done with a real dongle.

**Compatibility checks:** groups A to E, described in [compatibility.md](compatibility.md).

### Decisions made in phase 1

| Decision | Reason |
| --- | --- |
| The DSP, driver and simulator files are reused without changes. Two files changed only in their texts, see [docs/analysis.md](docs/analysis.md) | The radio part worked. A check compares every reused file with SOURCE |
| The interface is new and lives in `app/ui/` as ES modules. The reused files in `app/js/` stay classic scripts | No build step, and the reused files can be compared line by line |
| `reference/` holds a full copy of SOURCE. The app never loads it, but the checks do | The check on USB commands runs both programs side by side |
| The parts were written close together, and the loop ran on the whole afterwards | The parts depend on each other. This differs from the request, which asked for the loop after each part. The bugs that were found are in [bugreport.md](bugreport.md). The first five were fixed inside the part commits, the later ones in commits of their own |
| Going back in time works for the picture only | Keeping sound and I/Q data belongs to phase 3. The app says that the sound stays live |
| The simulated digital voice mode of SOURCE is left out | It shows decoding that does not take place |
| Settings are kept in the browser, without the server file of SOURCE | Works on every web server. Power and mute are not kept, so the app never starts with unexpected sound |
| Playwright is the only development dependency | Needed for four browsers. The app itself has no dependencies |
| The checks use their own small web server; `--base` tests the app on another one | The same checks can run against the server from the README |
| Firefox gets a virtual sound card in GitHub Actions | Firefox does not start its sound clock on a computer without a sound card |

### The compatibility loop

After every change: run the checks. When one fails: find the cause, write a test that shows it, make the smallest fix, run everything again, record it in [bugreport.md](bugreport.md), and commit the fix by itself. Never remove or weaken a check to get a pass. After three failed attempts: disable only that control, and add it to [Todo.md](Todo.md).

## Phase 2: FM and sound

**Status:** not started ([report](reports/phase-2-report.md))

**Goal:** Better sound and the parts of FM that are missing: stereo and RDS.

**Features:**

- [FM stereo](missingfeatures.md#fm-stereo) (feasibility A, priority 1)
- [RDS: station name, radio text, PI, PTY, traffic, alternative frequencies, RT+](missingfeatures.md#fm-rds) (feasibility A, priority 1)
- [Exact tuning in SSB and CW with the R820T](missingfeatures.md#ssb-offset) (feasibility A, priority 1)
- [SAM (synchronous AM)](missingfeatures.md#mode-sam) (feasibility A, priority 2)
- [NR2, LogMMSE and other spectral noise reduction](missingfeatures.md#nr2) (feasibility A, priority 2)
- [Equaliser, bass, treble, high-pass](missingfeatures.md#equaliser) (feasibility A, priority 2)
- [DSB and ISB](missingfeatures.md#mode-dsb-isb) (feasibility A, priority 3)
- [Raw I/Q as sound](missingfeatures.md#mode-raw) (feasibility A, priority 3)
- [Noise reduction with a neural network](missingfeatures.md#nr-ai) (feasibility A, priority 3)
- [Automatic fine tuning (AFC, SSB fine tuning)](missingfeatures.md#afc) (feasibility A, priority 3)
- [Automatic mode for each band](missingfeatures.md#auto-mode) (feasibility A, priority 3)

**Dependencies:** Phase 1. The DSP worker (`app/js/dsp-worker.js`) gets its first real changes.

**Risks:** More work per sample can cause drop-outs on slow computers. A change to the DSP worker can break modes that work now. A neural model may have no suitable licence.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Every new filter or demodulator is measured with a generated signal in the simulator and through the mock dongle. The full loop of phase 1 runs as well.

## Phase 3: Recording, replay and workflow

**Status:** not started ([report](reports/phase-3-report.md))

**Goal:** Keep what was received: recording, going back with sound, planned work, and faster working.

**Features:**

- [Hearing the past 60 seconds](missingfeatures.md#replay-audio) (feasibility A, priority 1)
- [Recording sound to WAV](missingfeatures.md#rec-audio) (feasibility A, priority 1)
- [Recording I/Q to SigMF or WAV](missingfeatures.md#rec-iq) (feasibility A, priority 1)
- [Tuning to a missed signal in the past](missingfeatures.md#replay-iq) (feasibility A, priority 2)
- [Playing I/Q files](missingfeatures.md#play-iq) (feasibility A, priority 2)
- [Recording by itself when the scanner stops](missingfeatures.md#auto-record) (feasibility A, priority 2)
- [Scheduler](missingfeatures.md#scheduler) (feasibility A, priority 2)
- [Free range scan with a hit table](missingfeatures.md#range-scan) (feasibility A, priority 2)
- [More languages](missingfeatures.md#languages) (feasibility A, priority 2)
- [Speeding up with GPU or NPU](missingfeatures.md#gpu-npu) (feasibility A, priority 3)
- [Exporting one signal from the waterfall as a SigMF clip](missingfeatures.md#iq-clip) (feasibility A, priority 3)
- [Voice scanner that stops only on speech](missingfeatures.md#voice-scan) (feasibility A, priority 3)
- [SNR graph and tuning beeps](missingfeatures.md#snr-graph) (feasibility A, priority 3)
- [View presets P1 to P3](missingfeatures.md#presets-view) (feasibility A, priority 3)
- [Colour themes for the interface](missingfeatures.md#themes) (feasibility A, priority 3)
- [Floating meters, VU meter and clock](missingfeatures.md#meters) (feasibility A, priority 3)
- [Searching for a command with Ctrl+K](missingfeatures.md#command-search) (feasibility A, priority 3)
- [Session card to share](missingfeatures.md#session-card) (feasibility A, priority 3)
- [MIDI controllers](missingfeatures.md#midi) (feasibility A, priority 3)
- [Memory of the last frequency for each band](missingfeatures.md#band-stacks) (feasibility A, priority 3)
- [Locking the filter width](missingfeatures.md#width-lock) (feasibility A, priority 3)
- [Memories in a file next to the server](missingfeatures.md#mem-file) (feasibility B, priority 3)
- [Sleep timer](missingfeatures.md#sleep-timer) (feasibility A, priority 3)
- [RTL-SDR with E4000, FC0012, FC0013 or FC2580](missingfeatures.md#tuners-other) (feasibility A, priority 3)

**Dependencies:** Phase 2 for the recording of processed sound. The File System Access API for long files, with a normal download as fallback.

**Risks:** I/Q data is large: 4 MB per second at 2.048 MS/s. Browsers limit storage and slow down tabs in the background.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Storage full, permission refused and a closed tab each give a clear message. Recording runs for 10 minutes without dropped samples. The full loop of phase 1 runs as well.

## Phase 4: Text decoders

**Status:** not started ([report](reports/phase-4-report.md))

**Goal:** Turn text modes and pictures into text and images.

**Features:**

- [RTTY](missingfeatures.md#dec-rtty) (feasibility A, priority 1)
- [CW (Morse)](missingfeatures.md#dec-cw) (feasibility A, priority 1)
- [PSK31 and PSK63](missingfeatures.md#dec-psk) (feasibility A, priority 2)
- [NAVTEX and SITOR](missingfeatures.md#dec-navtex) (feasibility A, priority 2)
- [WEFAX (weather charts)](missingfeatures.md#dec-wefax) (feasibility A, priority 2)
- [CW skimmer and RTTY skimmer for the whole window](missingfeatures.md#skimmer) (feasibility A, priority 2)
- [SSTV and KG-SSTV](missingfeatures.md#dec-sstv) (feasibility A, priority 3)
- [Olivia, Contestia, Feld-Hell, MFSK16, DominoEX, THOR](missingfeatures.md#dec-olivia) (feasibility A, priority 3)
- [2G ALE, ARDOP, STANAG 4285, MIL-STD-188-110](missingfeatures.md#dec-hf) (feasibility A, priority 3)

**Dependencies:** Phase 2 for exact tuning in SSB. A separate decoder worker with a fixed interface, which phases 5 to 8 use too.

**Risks:** Real signals fade and drift, so generated signals are too easy. Several decoders at once need much computing time.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Each decoder gets generated signals with noise, frequency error and fading, and pure noise that must give no text. The full loop of phase 1 runs as well.

## Phase 5: Weak signals

**Status:** not started ([report](reports/phase-5-report.md))

**Goal:** Decode FT8, FT4, WSPR and related modes and show where the stations are.

**Features:**

- [FT8 and FT4](missingfeatures.md#weak-ft8) (feasibility A, priority 1)
- [WSPR](missingfeatures.md#weak-wspr) (feasibility A, priority 2)
- [JS8](missingfeatures.md#weak-js8) (feasibility A, priority 3)
- [MSK144, FST4, FST4W, Q65, PI4](missingfeatures.md#weak-other) (feasibility A, priority 3)
- [Map or globe of received stations](missingfeatures.md#weak-map) (feasibility A, priority 3)

**Dependencies:** Phase 4 (decoder worker) and phase 2 (exact tuning). The clock of the computer must be right within a second.

**Risks:** The error correction is complex. Existing programs have the GPL licence, so copying code has consequences for the licence of this project.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Decoding ends before the next period starts. A wrong clock is noticed and reported. The full loop of phase 1 runs as well.

## Phase 6: Aviation, shipping, packet and sensors

**Status:** not started ([report](reports/phase-6-report.md))

**Goal:** Read aircraft, ships, packets and sensors.

**Features:**

- [ADS-B and UAT](missingfeatures.md#dec-adsb) (feasibility A, priority 1)
- [AIS](missingfeatures.md#dec-ais) (feasibility A, priority 1)
- [APRS and AX.25, 1200 and 9600 baud](missingfeatures.md#dec-aprs) (feasibility A, priority 1)
- [ACARS and VDL2](missingfeatures.md#dec-acars) (feasibility A, priority 2)
- [DSC](missingfeatures.md#dec-dsc) (feasibility A, priority 2)
- [Sensors at 433 and 868 MHz](missingfeatures.md#dec-ism) (feasibility A, priority 2)
- [HFDL and SELCAL](missingfeatures.md#dec-hfdl) (feasibility A, priority 3)
- [POCSAG](missingfeatures.md#dec-pocsag) (feasibility A, priority 3)
- [LoRa, Meshtastic and MeshCore](missingfeatures.md#dec-lora) (feasibility A, priority 3)
- [Weather balloons](missingfeatures.md#dec-sonde) (feasibility A, priority 3)
- [VOR](missingfeatures.md#dec-vor) (feasibility A, priority 3)

**Dependencies:** Phase 4 (decoder worker). ADS-B needs 2.0 or 2.4 MS/s without dropped samples.

**Risks:** Privacy and law: some messages are not meant for others. High data rates in JavaScript may need WebAssembly, which must then be committed ready to use, because there is no build step.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Checksums are tested with right and damaged frames. The sound goes on without drop-outs while decoding. The full loop of phase 1 runs as well.

## Phase 7: Digital voice and digital broadcasting

**Status:** not started ([report](reports/phase-7-report.md))

**Goal:** Digital voice and digital radio, starting with DAB+ and the open modes.

**Features:**

- [DAB+](missingfeatures.md#bc-dab) (feasibility A, priority 1)
- [DMR](missingfeatures.md#voice-dmr) (feasibility A, priority 2)
- [M17 and FreeDV](missingfeatures.md#voice-open) (feasibility A, priority 2)
- [D-STAR, YSF, NXDN, P25, ProVoice](missingfeatures.md#voice-other) (feasibility A, priority 3)
- [TETRA](missingfeatures.md#voice-tetra) (feasibility A, priority 3)
- [DRM](missingfeatures.md#bc-drm) (feasibility A, priority 3)
- [HD Radio, ISDB-Tsb, CDR](missingfeatures.md#bc-hd) (feasibility A, priority 3)

**Dependencies:** Phase 4 (decoder worker). AAC decoding through WebCodecs where the browser has it.

**Risks:** Licence of the AMBE+2 speech codec. Encrypted networks. DAB+ needs much computing time.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Without the needed codec the button is disabled with the reason. Encrypted speech is never presented as working. The full loop of phase 1 runs as well.

## Phase 8: Satellites and radio astronomy

**Status:** not started ([report](reports/phase-8-report.md))

**Goal:** Predict passes, correct Doppler shift, decode satellites and support simple radio astronomy.

**Features:**

- [Passes of satellites](missingfeatures.md#sat-passes) (feasibility B, priority 1)
- [Doppler correction](missingfeatures.md#sat-doppler) (feasibility B, priority 1)
- [Pictures from Meteor-M (LRPT)](missingfeatures.md#sat-meteor) (feasibility A, priority 2)
- [QO-100: beacon lock and drift correction](missingfeatures.md#sat-qo100) (feasibility A, priority 2)
- [Map of orbits, polar plot](missingfeatures.md#sat-map) (feasibility B, priority 3)
- [Telemetry of small satellites (AX.25, AX100, CCSDS, AO-40)](missingfeatures.md#sat-data) (feasibility A, priority 3)
- [Measuring the hydrogen line](missingfeatures.md#sat-hydrogen) (feasibility A, priority 3)
- [Voyager and other deep space probes, moon planning](missingfeatures.md#sat-deep) (feasibility B, priority 3)
- [Time signals DCF77, WWVB, MSF, HI-Line](missingfeatures.md#time-signals) (feasibility A, priority 3)

**Dependencies:** Phase 4. Orbit data from the internet or from a file of the user. The location of the user, which stays in the browser.

**Risks:** Orbit data gets old. The signals are weak and need a good antenna.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Works with a stored orbit file without the internet. Old orbit data is labelled with its age. The full loop of phase 1 runs as well.

## Phase 9: External data, network and station

**Status:** not started ([report](reports/phase-9-report.md))

**Goal:** Data from the internet, other devices in the house, and station equipment.

**Features:**

- [Space weather: solar flux, Kp, X-rays, solar wind, aurora](missingfeatures.md#wx-data) (feasibility B, priority 1)
- [MUF, ionosondes and band outlook](missingfeatures.md#wx-muf) (feasibility B, priority 2)
- [DX Cluster, Reverse Beacon Network, POTA and SOTA](missingfeatures.md#spots) (feasibility B, priority 2)
- [Listening from a phone or second computer](missingfeatures.md#lan) (feasibility B, priority 2)
- [rtl_tcp, SpyServer, KiwiSDR, WebSDR and other network receivers](missingfeatures.md#net-rx) (feasibility B, priority 2)
- [Station logo](missingfeatures.md#rds-logo) (feasibility B, priority 3)
- [Reports from PSK Reporter and WSPRnet](missingfeatures.md#weak-report) (feasibility B, priority 3)
- [Map with aircraft and ships](missingfeatures.md#live-map) (feasibility B, priority 3)
- [Globe with day and night](missingfeatures.md#wx-globe) (feasibility B, priority 3)
- [Network DMR (BrandMeister, TGIF, FreeDMR)](missingfeatures.md#net-dmr) (feasibility B, priority 3)
- [Logbook, awards, ADIF, LoTW, eQSL and QRZ](missingfeatures.md#logbook) (feasibility B, priority 3)
- [CAT, Hamlib, TCI, OmniRig](missingfeatures.md#cat) (feasibility B, priority 3)
- [Rotor, amplifier, antenna tuner, relays, station console](missingfeatures.md#station-console) (feasibility B, priority 3)
- [Airspy, HackRF, SDRplay and other receivers](missingfeatures.md#other-sdr) (feasibility B, priority 3)

**Dependencies:** A decision of the user about external services. A small local helper, based on `app/tools/sdr-server.py`.

**Risks:** Sources change or stop. Accounts and passwords must be stored safely. A helper that is reachable from the network must be secured.

**Completion criteria:** every item of this phase in [Todo.md](Todo.md) meets its "done when" line, `npm test` passes in all four browsers, and the documents are updated.

**Compatibility checks:** Every source can be switched off, and the app works fully offline. Nothing is sent without permission. The full loop of phase 1 runs as well.
