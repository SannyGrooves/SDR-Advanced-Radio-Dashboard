# Todo

Open bugs first, then the work with feasibility A or B from [missingfeatures.md](missingfeatures.md), grouped by phase and sorted by priority (1 is first). Each item links to its row and has a completion criterion.

## Phase 1: open points of the GUI

No open bugs. All bugs in [bugreport.md](bugreport.md) are fixed.

- [ ] **1** [Test with a real dongle](reports/phase-1-report.md#needs-hardware-test). Done when: steps H1 to H17 have a result in the phase 1 report, and each difference is in bugreport.md.
- [ ] **2** [Follow the memory of the browser for an hour](reports/phase-1-report.md#the-10-minute-run). Done when: it stops rising, or the cause is in bugreport.md.
- [ ] **2** [Check the frequencies on the screens for text, weak signals and satellites](missingfeatures.md#limits-that-are-not-features). Done when: each one has a source and a date in `app/ui/catalog.js`.
- [ ] **2** [Try Safari, Windows, macOS and Android](compatibility.md). Done when: the app loads there, the simulator runs, and compatibility.md has the results.

## Phase 2: FM and sound

- [ ] **1** [FM stereo](missingfeatures.md#fm-stereo). Done when: A test signal with a pilot and different tones left and right gives the right tone in each channel, with more than 25 dB separation.
- [ ] **1** [RDS: station name, radio text, PI, PTY, traffic, alternative frequencies, RT+](missingfeatures.md#fm-rds). Done when: A generated RDS signal gives the exact PS, RT, PI and PTY, and random noise gives no text.
- [ ] **1** [Exact tuning in SSB and CW with the R820T](missingfeatures.md#ssb-offset). Done when: The mock dongle at five frequencies gives tones within 3 Hz of the expected pitch.
- [ ] **2** [SAM (synchronous AM)](missingfeatures.md#mode-sam). Done when: With selective fading in the test signal the distortion is lower than with AM.
- [ ] **2** [NR2, LogMMSE and other spectral noise reduction](missingfeatures.md#nr2). Done when: A voice signal at 6 dB SNR gains at least 4 dB without drop-outs.
- [ ] **2** [Equaliser, bass, treble, high-pass](missingfeatures.md#equaliser). Done when: Each band changes a test tone by the chosen number of dB, within 1 dB.
- [ ] **3** [DSB and ISB](missingfeatures.md#mode-dsb-isb). Done when: ISB gives the lower sideband left and the upper sideband right.
- [ ] **3** [Raw I/Q as sound](missingfeatures.md#mode-raw). Done when: I and Q of a test tone appear left and right with 90 degrees between them.
- [ ] **3** [Noise reduction with a neural network](missingfeatures.md#nr-ai). Done when: Runs in real time on a laptop with 4 cores, and the model has a licence that allows sharing.
- [ ] **3** [Automatic fine tuning (AFC, SSB fine tuning)](missingfeatures.md#afc). Done when: An FM signal that is 3 kHz off is centred within 2 seconds.
- [ ] **3** [Automatic mode for each band](missingfeatures.md#auto-mode). Done when: A switch turns it on, and crossing a band edge picks the mode of the band plan.

## Phase 3: Recording, replay and workflow

- [ ] **1** [Hearing the past 60 seconds](missingfeatures.md#replay-audio). Done when: Going back 10 seconds plays the sound of that moment, and Live returns without a gap of more than 0.3 s.
- [ ] **1** [Recording sound to WAV](missingfeatures.md#rec-audio). Done when: A recording of 60 seconds has the right length and tone, and opens in another program.
- [ ] **1** [Recording I/Q to SigMF or WAV](missingfeatures.md#rec-iq). Done when: A file of 10 minutes at 2.048 MS/s has no missing samples, and its SigMF metadata is valid.
- [ ] **2** [Tuning to a missed signal in the past](missingfeatures.md#replay-iq). Done when: A double click on an old signal plays it from the stored I/Q data.
- [ ] **2** [Playing I/Q files](missingfeatures.md#play-iq). Done when: A recorded file gives the same tone and picture as the live signal.
- [ ] **2** [Recording by itself when the scanner stops](missingfeatures.md#auto-record). Done when: Each stop gives one file with time and frequency in its name.
- [ ] **2** [Scheduler](missingfeatures.md#scheduler). Done when: A planned item tunes at the right minute, also when the tab is in the background.
- [ ] **2** [Free range scan with a hit table](missingfeatures.md#range-scan). Done when: A scan from 145 to 146 MHz lists every test signal with its level.
- [ ] **2** [More languages](missingfeatures.md#languages). Done when: English can be chosen, and the check on missing texts covers both languages.
- [ ] **3** [Speeding up with GPU or NPU](missingfeatures.md#gpu-npu). Done when: The FFT on WebGPU gives the same values as on the CPU, within 0.1 dB.
- [ ] **3** [Exporting one signal from the waterfall as a SigMF clip](missingfeatures.md#iq-clip). Done when: The clip contains only the chosen time and frequencies.
- [ ] **3** [Voice scanner that stops only on speech](missingfeatures.md#voice-scan). Done when: Stops on speech and skips noise and a steady carrier in a test set.
- [ ] **3** [SNR graph and tuning beeps](missingfeatures.md#snr-graph). Done when: The graph shows the last 5 minutes, and the beeps go faster when the SNR rises.
- [ ] **3** [View presets P1 to P3](missingfeatures.md#presets-view). Done when: Three sets can be stored and called up.
- [ ] **3** [Colour themes for the interface](missingfeatures.md#themes). Done when: Each theme passes the layout check and has readable contrast.
- [ ] **3** [Floating meters, VU meter and clock](missingfeatures.md#meters). Done when: A meter can be moved and comes back in the same place.
- [ ] **3** [Searching for a command with Ctrl+K](missingfeatures.md#command-search). Done when: Every frequency, band and screen can be opened with the keyboard.
- [ ] **3** [Session card to share](missingfeatures.md#session-card). Done when: The picture shows frequency, mode and waterfall, and nothing private.
- [ ] **3** [MIDI controllers](missingfeatures.md#midi). Done when: A knob of a MIDI mock tunes in the chosen step.
- [ ] **3** [Memory of the last frequency for each band](missingfeatures.md#band-stacks). Done when: Returning to a band returns to the last frequency and mode.
- [ ] **3** [Locking the filter width](missingfeatures.md#width-lock). Done when: With the lock on, a change of mode keeps the width.
- [ ] **3** [Memories in a file next to the server](missingfeatures.md#mem-file). Done when: Memories can be exported and imported, and survive clearing the browser.
- [ ] **3** [Sleep timer](missingfeatures.md#sleep-timer). Done when: The sound stops after the chosen time.
- [ ] **3** [RTL-SDR with E4000, FC0012, FC0013 or FC2580](missingfeatures.md#tuners-other). Done when: A mock of the tuner gets the same commands as from librtlsdr, and a real one is tested.

## Phase 4: Text decoders

- [ ] **1** [RTTY](missingfeatures.md#dec-rtty). Done when: A generated message at 10 dB SNR is read without errors.
- [ ] **1** [CW (Morse)](missingfeatures.md#dec-cw). Done when: Text at 12, 20 and 30 words per minute is read with less than 2 % errors at 10 dB SNR.
- [ ] **2** [PSK31 and PSK63](missingfeatures.md#dec-psk). Done when: A generated message is read without errors, also 5 Hz off.
- [ ] **2** [NAVTEX and SITOR](missingfeatures.md#dec-navtex). Done when: A generated message with errors is corrected by the repeated characters.
- [ ] **2** [WEFAX (weather charts)](missingfeatures.md#dec-wefax). Done when: A generated test chart comes out straight and complete.
- [ ] **2** [CW skimmer and RTTY skimmer for the whole window](missingfeatures.md#skimmer). Done when: Twenty signals at once are read without drop-outs in the sound.
- [ ] **3** [SSTV and KG-SSTV](missingfeatures.md#dec-sstv). Done when: A generated picture in Martin and Scottie is recognisable, with the right mode.
- [ ] **3** [Olivia, Contestia, Feld-Hell, MFSK16, DominoEX, THOR](missingfeatures.md#dec-olivia). Done when: Each mode reads its own generated message.
- [ ] **3** [2G ALE, ARDOP, STANAG 4285, MIL-STD-188-110](missingfeatures.md#dec-hf). Done when: ALE reads the call signs from a generated signal.

## Phase 5: Weak signals

- [ ] **1** [FT8 and FT4](missingfeatures.md#weak-ft8). Done when: A public or generated test recording gives the expected messages.
- [ ] **2** [WSPR](missingfeatures.md#weak-wspr). Done when: A generated signal at -25 dB gives the call sign, locator and power.
- [ ] **3** [JS8](missingfeatures.md#weak-js8). Done when: A generated message is read.
- [ ] **3** [MSK144, FST4, FST4W, Q65, PI4](missingfeatures.md#weak-other). Done when: Each mode reads its own generated message.
- [ ] **3** [Map or globe of received stations](missingfeatures.md#weak-map). Done when: A locator appears at the right place.

## Phase 6: Aviation, shipping, packet and sensors

- [ ] **1** [ADS-B and UAT](missingfeatures.md#dec-adsb). Done when: Recorded frames with a right checksum give the aircraft, height and position.
- [ ] **1** [AIS](missingfeatures.md#dec-ais). Done when: Generated frames on both channels give the ship number and position.
- [ ] **1** [APRS and AX.25, 1200 and 9600 baud](missingfeatures.md#dec-aprs). Done when: A generated packet is read, and a packet with a wrong checksum is refused.
- [ ] **2** [ACARS and VDL2](missingfeatures.md#dec-acars). Done when: A generated ACARS message is read with a right checksum.
- [ ] **2** [DSC](missingfeatures.md#dec-dsc). Done when: A generated call gives the right numbers.
- [ ] **2** [Sensors at 433 and 868 MHz](missingfeatures.md#dec-ism). Done when: Three common sensors are read from generated signals.
- [ ] **3** [HFDL and SELCAL](missingfeatures.md#dec-hfdl). Done when: A generated message is read.
- [ ] **3** [POCSAG](missingfeatures.md#dec-pocsag). Done when: A generated message is read. The screen explains the legal limit.
- [ ] **3** [LoRa, Meshtastic and MeshCore](missingfeatures.md#dec-lora). Done when: A generated LoRa packet is read, and Meshtastic with an own key too.
- [ ] **3** [Weather balloons](missingfeatures.md#dec-sonde). Done when: A generated RS41 frame gives position and height.
- [ ] **3** [VOR](missingfeatures.md#dec-vor). Done when: A generated signal gives the bearing within 2 degrees.

## Phase 7: Digital voice and digital broadcasting

- [ ] **1** [DAB+](missingfeatures.md#bc-dab). Done when: A generated or recorded block gives the station list, and one station plays for 5 minutes.
- [ ] **2** [DMR](missingfeatures.md#voice-dmr). Done when: A test signal gives colour code, slot and talk group. Speech only when the codec may be used.
- [ ] **2** [M17 and FreeDV](missingfeatures.md#voice-open). Done when: A generated signal gives the call sign and understandable speech.
- [ ] **3** [D-STAR, YSF, NXDN, P25, ProVoice](missingfeatures.md#voice-other). Done when: Headers and call signs are read from test signals.
- [ ] **3** [TETRA](missingfeatures.md#voice-tetra). Done when: Network data of an open test signal is read. Encrypted calls stay silent and are labelled.
- [ ] **3** [DRM](missingfeatures.md#bc-drm). Done when: A test signal gives the station name and sound.
- [ ] **3** [HD Radio, ISDB-Tsb, CDR](missingfeatures.md#bc-hd). Done when: A recorded signal gives the station name and sound.

## Phase 8: Satellites and radio astronomy

- [ ] **1** [Passes of satellites](missingfeatures.md#sat-passes). Done when: The passes of a day match a reference program within 30 seconds.
- [ ] **1** [Doppler correction](missingfeatures.md#sat-doppler). Done when: The frequency follows a calculated pass within 50 Hz at 437 MHz.
- [ ] **2** [Pictures from Meteor-M (LRPT)](missingfeatures.md#sat-meteor). Done when: A recorded pass gives a picture.
- [ ] **2** [QO-100: beacon lock and drift correction](missingfeatures.md#sat-qo100). Done when: With an offset set, the display shows 10489 MHz, and a drifting test beacon stays within 10 Hz.
- [ ] **3** [Map of orbits, polar plot](missingfeatures.md#sat-map). Done when: The position matches the calculated one within 1 degree.
- [ ] **3** [Telemetry of small satellites (AX.25, AX100, CCSDS, AO-40)](missingfeatures.md#sat-data). Done when: A generated frame of each type is read.
- [ ] **3** [Measuring the hydrogen line](missingfeatures.md#sat-hydrogen). Done when: A weak bump in generated noise becomes visible after averaging.
- [ ] **3** [Voyager and other deep space probes, moon planning](missingfeatures.md#sat-deep). Done when: Rise and set times match a reference within a minute, and the screen says that reception is not possible.
- [ ] **3** [Time signals DCF77, WWVB, MSF, HI-Line](missingfeatures.md#time-signals). Done when: A generated DCF77 minute gives the right date and time.

## Phase 9: External data, network and station

- [ ] **1** [Space weather: solar flux, Kp, X-rays, solar wind, aurora](missingfeatures.md#wx-data). Done when: Values show their source and time. Old or missing data is shown as such.
- [ ] **2** [MUF, ionosondes and band outlook](missingfeatures.md#wx-muf). Done when: The value matches the source, with place and time.
- [ ] **2** [DX Cluster, Reverse Beacon Network, POTA and SOTA](missingfeatures.md#spots). Done when: A spot appears in the spectrum and tunes when clicked.
- [ ] **2** [Listening from a phone or second computer](missingfeatures.md#lan). Done when: A second device plays the sound with less than 1 second of delay.
- [ ] **2** [rtl_tcp, SpyServer, KiwiSDR, WebSDR and other network receivers](missingfeatures.md#net-rx). Done when: The helper passes on an rtl_tcp test stream and tuning works.
- [ ] **3** [Station logo](missingfeatures.md#rds-logo). Done when: A logo appears only when the PI code matches, and the app works without the list.
- [ ] **3** [Reports from PSK Reporter and WSPRnet](missingfeatures.md#weak-report). Done when: Reports are shown with their source, and nothing is sent without permission.
- [ ] **3** [Map with aircraft and ships](missingfeatures.md#live-map). Done when: Works with a simple coastline in the app itself, without the internet.
- [ ] **3** [Globe with day and night](missingfeatures.md#wx-globe). Done when: The day and night line is right within 1 degree on two test dates.
- [ ] **3** [Network DMR (BrandMeister, TGIF, FreeDMR)](missingfeatures.md#net-dmr). Done when: Decide first whether this belongs in the project.
- [ ] **3** [Logbook, awards, ADIF, LoTW, eQSL and QRZ](missingfeatures.md#logbook). Done when: An ADIF file comes out the same after import and export.
- [ ] **3** [CAT, Hamlib, TCI, OmniRig](missingfeatures.md#cat). Done when: A Hamlib test radio follows the frequency in the chosen direction.
- [ ] **3** [Rotor, amplifier, antenna tuner, relays, station console](missingfeatures.md#station-console). Done when: A simulated rotor moves to the asked direction.
- [ ] **3** [Airspy, HackRF, SDRplay and other receivers](missingfeatures.md#other-sdr). Done when: A helper passes on I/Q data of one other receiver.
