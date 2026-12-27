# Missing features

This list compares the app with the feature list on https://skysdr.com/nl/#features (read on 27 December 2026) and with the screenshots in `skysdr-images/images/gui/`. It holds everything that does **not** work with an RTL-SDR over WebUSB, whether or not it is visible in the interface. What does work is in [README.md](README.md).

**Feasibility**

- **A**: possible in the browser
- **B**: needs an external data source or a local helper program
- **C**: not possible with an RTL-SDR

"Possible" is an assessment, not a promise. Nothing in this list has been built or tried. Visible controls are disabled and carry the label "Nog niet beschikbaar". The phases are described in [development.md](development.md), and the work is listed in [Todo.md](Todo.md).

Total: 94 rows. A: 71, B: 19, C: 4.

## Reception and sound

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="fm-stereo"></a>FM stereo | Yes, RDS screen | Disabled button. FM broadcast plays in mono | No pilot detection and no L-R decoding in the DSP code | A | 2 |
| <a id="fm-rds"></a>RDS: station name, radio text, PI, PTY, traffic, alternative frequencies, RT+ | Yes, RDS screen | Empty fields and disabled buttons | No 57 kHz demodulator and no block decoder | A | 2 |
| <a id="rds-logo"></a>Station logo | Yes, RDS screen | Disabled button | Logos have to come from a public list on the internet | B | 9 |
| <a id="ssb-offset"></a>Exact tuning in SSB and CW with the R820T | No | SSB and CW are up to 27.5 Hz off at 125 MHz, and up to 220 Hz at the top of the tuner range | The tuner tunes in steps (55 Hz at 125 MHz). The driver does not report what is left over. SOURCE has the same offset | A | 2 |
| <a id="mode-sam"></a>SAM (synchronous AM) | Yes, mode list | Disabled button | No carrier tracking | A | 2 |
| <a id="mode-dsb-isb"></a>DSB and ISB | Yes, mode list | Disabled buttons | No demodulator | A | 2 |
| <a id="mode-raw"></a>Raw I/Q as sound | No | Not built | No mode for it | A | 2 |
| <a id="nr2"></a>NR2, LogMMSE and other spectral noise reduction | Yes, sound settings | Disabled button | Only the noise reduction of SOURCE is built in | A | 2 |
| <a id="nr-ai"></a>Noise reduction with a neural network | Yes, sound settings | Disabled button | Needs a trained model with a free licence that runs fast enough in the browser | A | 2 |
| <a id="equaliser"></a>Equaliser, bass, treble, high-pass | Yes, sound settings | Disabled button | No filters behind the demodulator | A | 2 |
| <a id="afc"></a>Automatic fine tuning (AFC, SSB fine tuning) | No | Not built | No measurement of the error in frequency | A | 2 |
| <a id="auto-mode"></a>Automatic mode for each band | Partly, scanner | Works while scanning, with bands and with presets. Tuning by hand does not change the mode | Not built for tuning by hand | A | 2 |
| <a id="gpu-npu"></a>Speeding up with GPU or NPU | No | Not built | The sound path runs on the CPU and keeps up. WebGL 2 is used only for the 3D picture | A | 3 |

## Recording, replay and workflow

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="replay-audio"></a>Hearing the past 60 seconds | Yes, bar below the waterfall | The bar goes back in the picture. The sound stays live, and the app says so | No buffer for sound | A | 3 |
| <a id="replay-iq"></a>Tuning to a missed signal in the past | No | Not built | I/Q data is not kept. 60 seconds at 2.048 MS/s needs 246 MB | A | 3 |
| <a id="rec-audio"></a>Recording sound to WAV | Yes, sound settings | Disabled button | No recorder | A | 3 |
| <a id="rec-iq"></a>Recording I/Q to SigMF or WAV | Yes, sound settings | Disabled button | No recorder. Long recordings must go to disk while they run | A | 3 |
| <a id="play-iq"></a>Playing I/Q files | No | Not built | No source that reads files | A | 3 |
| <a id="iq-clip"></a>Exporting one signal from the waterfall as a SigMF clip | No | Not built | Needs the I/Q buffer | A | 3 |
| <a id="auto-record"></a>Recording by itself when the scanner stops | No | Not built | Needs the sound recorder | A | 3 |
| <a id="scheduler"></a>Scheduler | Yes, scanner | Disabled button | Not built. The page has to stay open | A | 3 |
| <a id="voice-scan"></a>Voice scanner that stops only on speech | Yes, scanner | Disabled button | No speech detection | A | 3 |
| <a id="range-scan"></a>Free range scan with a hit table | Partly, scanner | Band scan, memory scan and autoscan work. A free start and end frequency does not exist | Not built | A | 3 |
| <a id="snr-graph"></a>SNR graph and tuning beeps | Yes, scanner | Disabled button | Not built | A | 3 |
| <a id="presets-view"></a>View presets P1 to P3 | No | Not built | Settings of the picture are kept, but only one set | A | 3 |
| <a id="themes"></a>Colour themes for the interface | No | One dark theme. The waterfall has several palettes | Not built | A | 3 |
| <a id="meters"></a>Floating meters, VU meter and clock | No | The S-meter is in the top bar | Not built | A | 3 |
| <a id="command-search"></a>Searching for a command with Ctrl+K | No | Not built | Not built | A | 3 |
| <a id="session-card"></a>Session card to share | No | Not built | Not built | A | 3 |
| <a id="midi"></a>MIDI controllers | No | Not built | Web MIDI exists in Chrome and Edge, but no mapping is built | A | 3 |
| <a id="band-stacks"></a>Memory of the last frequency for each band | No | Not built | Bands start at a fixed frequency | A | 3 |
| <a id="width-lock"></a>Locking the filter width | No | Not built | A new mode sets its own width again | A | 3 |
| <a id="languages"></a>More languages | No | Dutch only. All text is in `app/text/nl.js` | No translations yet | A | 3 |
| <a id="mem-file"></a>Memories in a file next to the server | No | Memories stay in this browser. SOURCE could also keep them in a file with its local server | The new app does not use that part of the server | B | 3 |
| <a id="sleep-timer"></a>Sleep timer | No | SOURCE has one, the new GUI does not | Not taken over | A | 3 |

## Text decoders

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="dec-rtty"></a>RTTY | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 4 |
| <a id="dec-cw"></a>CW (Morse) | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 4 |
| <a id="dec-psk"></a>PSK31 and PSK63 | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 4 |
| <a id="dec-navtex"></a>NAVTEX and SITOR | Yes, text decoders | Tuning works, decoding is disabled | No decoder. Reception below 24 MHz needs direct sampling | A | 4 |
| <a id="dec-wefax"></a>WEFAX (weather charts) | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 4 |
| <a id="dec-sstv"></a>SSTV and KG-SSTV | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 4 |
| <a id="dec-olivia"></a>Olivia, Contestia, Feld-Hell, MFSK16, DominoEX, THOR | Yes, Olivia only | Disabled button | No decoders | A | 4 |
| <a id="dec-hf"></a>2G ALE, ARDOP, STANAG 4285, MIL-STD-188-110 | No | Not built | No decoders. The content is often encrypted, and then only the frame can be read | A | 4 |
| <a id="skimmer"></a>CW skimmer and RTTY skimmer for the whole window | Yes, CW skimmer | Disabled button | Needs the single decoders first, and many of them at once | A | 4 |

## Weak signals

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="weak-ft8"></a>FT8 and FT4 | Yes, weak signals | Tuning works, decoding is disabled | No decoder. Needs a computer clock that is right within a second | A | 5 |
| <a id="weak-wspr"></a>WSPR | Yes, weak signals | Tuning works, decoding is disabled | No decoder | A | 5 |
| <a id="weak-js8"></a>JS8 | Yes, weak signals | Tuning works, decoding is disabled | No decoder | A | 5 |
| <a id="weak-other"></a>MSK144, FST4, FST4W, Q65, PI4 | Yes, except PI4 and FST4W | Tuning works for MSK144, decoding is disabled | No decoders | A | 5 |
| <a id="weak-map"></a>Map or globe of received stations | Yes, weak signals | Disabled button | Needs decoded locators first | A | 5 |
| <a id="weak-report"></a>Reports from PSK Reporter and WSPRnet | Yes, PSK Reporter | Disabled button | Data of other people, on the internet | B | 9 |

## Aviation, shipping, packet and sensors

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="dec-adsb"></a>ADS-B and UAT | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 6 |
| <a id="dec-ais"></a>AIS | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 6 |
| <a id="dec-aprs"></a>APRS and AX.25, 1200 and 9600 baud | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 6 |
| <a id="dec-acars"></a>ACARS and VDL2 | Yes, ACARS | Tuning works, decoding is disabled | No decoder | A | 6 |
| <a id="dec-hfdl"></a>HFDL and SELCAL | No | Not built | No decoder. Short wave needs direct sampling | A | 6 |
| <a id="dec-dsc"></a>DSC | Yes, text decoders | Tuning works, decoding is disabled | No decoder | A | 6 |
| <a id="dec-pocsag"></a>POCSAG | Yes, text decoders | Tuning works, decoding is disabled | No decoder. Reading messages for others can be against the law | A | 6 |
| <a id="dec-lora"></a>LoRa, Meshtastic and MeshCore | Yes, LoRa | Disabled button | No decoder | A | 6 |
| <a id="dec-ism"></a>Sensors at 433 and 868 MHz | No | Not built | No decoders | A | 6 |
| <a id="dec-sonde"></a>Weather balloons | No | Not built | No decoder | A | 6 |
| <a id="dec-vor"></a>VOR | No | Not built | No decoder | A | 6 |
| <a id="live-map"></a>Map with aircraft and ships | No | Not built | Needs ADS-B and AIS first. Map pictures come from outside | B | 9 |

## Digital voice and digital broadcasting

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="voice-dmr"></a>DMR | Yes, mode list | Disabled button | No decoder. The speech codec AMBE+2 has licence questions that must be settled first | A | 7 |
| <a id="voice-other"></a>D-STAR, YSF, NXDN, P25, ProVoice | No | Not built | The same codec question as DMR | A | 7 |
| <a id="voice-open"></a>M17 and FreeDV | No | Not built | The codec is free (Codec 2). RADE also needs a neural network | A | 7 |
| <a id="voice-tetra"></a>TETRA | No | Not built | Most networks are encrypted. Only open networks could be heard | A | 7 |
| <a id="bc-dab"></a>DAB+ | Yes, mode list | Disabled button. The band DAB tunes and shows the blocks | No OFDM decoder and no AAC decoder. One block fits in 2.048 MS/s | A | 7 |
| <a id="bc-drm"></a>DRM | Yes, mode list | Disabled button | No decoder. Short wave needs direct sampling | A | 7 |
| <a id="bc-hd"></a>HD Radio, ISDB-Tsb, CDR | No | Not built | No decoders. These systems are not used in the Netherlands | A | 7 |
| <a id="bc-tv"></a>Analogue television | No | Not built | A channel is 5 to 8 MHz wide. The RTL-SDR gives at most about 2.4 MHz without loss | C | None |

## Satellites and radio astronomy

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="sat-passes"></a>Passes of satellites | Yes, satellites | Disabled button | Needs fresh orbit data from the internet | B | 8 |
| <a id="sat-doppler"></a>Doppler correction | Yes, satellites | Disabled button | Needs passes first | B | 8 |
| <a id="sat-map"></a>Map of orbits, polar plot | Yes, satellites | Disabled button | Needs orbit data | B | 8 |
| <a id="sat-meteor"></a>Pictures from Meteor-M (LRPT) | Yes, satellites | Tuning works, there is no decoding | No decoder | A | 8 |
| <a id="sat-hrpt"></a>HRPT weather pictures | No | Not built | The signal is wider than the RTL-SDR can take in, at 1.7 GHz with a moving dish | C | None |
| <a id="sat-data"></a>Telemetry of small satellites (AX.25, AX100, CCSDS, AO-40) | No | Not built | No decoders | A | 8 |
| <a id="sat-qo100"></a>QO-100: beacon lock and drift correction | No | Not built | Reception works only with a dish and an LNB. No offset for an LNB in the app | A | 8 |
| <a id="sat-hydrogen"></a>Measuring the hydrogen line | Yes, satellites | Tuning to 1420.4058 MHz works, measuring is disabled | No long averaging and no baseline. Needs an antenna and a low-noise amplifier | A | 8 |
| <a id="sat-deep"></a>Voyager and other deep space probes, moon planning | Yes, Voyager | Disabled button | Rise and set times can be calculated from orbit data. Receiving Voyager is not possible with an RTL-SDR | B | 8 |
| <a id="sat-falcon"></a>Falcon 9 telemetry and video | No | Not built | Transmits above 2.2 GHz. The tuner stops at 1766 MHz | C | None |
| <a id="time-signals"></a>Time signals DCF77, WWVB, MSF, HI-Line | No | The library tunes to DCF77 and MSF. Reading the time is not built | No decoder. Below 500 kHz the app needs an upconverter setting, because the dongle is refused below 0.5 MHz | A | 8 |

## External data, network and station

| Feature | Visible in GUI | Current state | Reason | Feasibility | Phase |
| --- | --- | --- | --- | --- | --- |
| <a id="wx-data"></a>Space weather: solar flux, Kp, X-rays, solar wind, aurora | Yes, space weather | Tiles without numbers | The data has to come from the internet. The app fetches nothing | B | 9 |
| <a id="wx-muf"></a>MUF, ionosondes and band outlook | Yes, space weather | Tiles without numbers | The same | B | 9 |
| <a id="wx-globe"></a>Globe with day and night | Yes, space weather | Disabled button tile | Day and night can be calculated. Paths and aurora need data | B | 9 |
| <a id="spots"></a>DX Cluster, Reverse Beacon Network, POTA and SOTA | No | Not built | A web page cannot open the connections that clusters use. A local helper is needed | B | 9 |
| <a id="lan"></a>Listening from a phone or second computer | No | Not built | USB works only on the computer with the dongle. A helper has to send sound and picture on | B | 9 |
| <a id="net-rx"></a>rtl_tcp, SpyServer, KiwiSDR, WebSDR and other network receivers | Yes, rtl_tcp and KiwiSDR | Disabled buttons | A web page cannot open these connections by itself | B | 9 |
| <a id="net-dmr"></a>Network DMR (BrandMeister, TGIF, FreeDMR) | No | Not built | Not radio: needs accounts, a helper and the AMBE+2 codec | B | 9 |
| <a id="logbook"></a>Logbook, awards, ADIF, LoTW, eQSL and QRZ | No | Not built | A local logbook with ADIF is possible in the browser. Uploading needs accounts | B | 9 |
| <a id="cat"></a>CAT, Hamlib, TCI, OmniRig | No | Not built | Needs a local helper or a serial connection to a second radio | B | 9 |
| <a id="station-console"></a>Rotor, amplifier, antenna tuner, relays, station console | No | Not built | Needs other equipment and a helper | B | 9 |
| <a id="other-sdr"></a>Airspy, HackRF, SDRplay and other receivers | Yes, RTL-SDR panel | Disabled buttons | Outside this goal: each needs its own driver, and some work only with software of the maker | B | 9 |
| <a id="tuners-other"></a>RTL-SDR with E4000, FC0012, FC0013 or FC2580 | No | Refused with an explanation | The driver has code only for R820T, R820T2 and R828D | A | 3 |
| <a id="transmit"></a>Transmitting, including FT8, CW and QO-100 | No | Not built | An RTL-SDR can only receive | C | None |

## Limits that are not features

- The SNR of a strong FM station that fills the whole window is an estimate, because there is little empty spectrum to measure the noise in. SOURCE works the same way.
- A large jump in frequency gives a short gap in the sound of the dongle while the tuner settles. SOURCE has it too.
- SOURCE has a simulated digital voice mode. It is left out on purpose, because it shows invented decoding.
- Frequencies on the screens for text, weak signals and satellites are the commonly used ones. They were written down from general knowledge and not checked one by one against an official source.
