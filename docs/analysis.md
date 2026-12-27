# Analysis of SOURCE and of the screenshots

SOURCE is `SannyGrooves/sdr-radio-dashboard`, folder `v3/`, commit `5e24a4dd8ee58b9640a86758bc145daf42f67e19`. An exact copy is in `reference/sdr-radio-dashboard/`. It is only there to compare with. The app loads nothing from it.

## 1. Signal path

```
RTL-SDR ──WebUSB──> usb-worker.js (RtlSource)  ──┐ IQ blocks (32 ms, 8 bit, every block is acknowledged)
simulator ────────> sim-worker.js (SimEngine)  ──┤ over a MessagePort
                                                 v
                                         dsp-worker.js
                    ┌───────────────┬────────────┴───────────┐
                    │ meter, spec, wide, fit (postMessage)   │ audio over a MessagePort
                    v                                        v
             user interface (page)              audio-worklet.js ──> AnalyserNode ──> speakers
```

- Without WebUSB in workers, or when the worker cannot claim the dongle, `RtlUsb` reads on the page.
- The audio worklet reports its fill level. The DSP worker corrects its resampler with it, because the crystal of the dongle and the clock of the sound card differ.
- When the DSP worker is behind by more than 8 blocks, `RtlSource` drops blocks and counts them. Delay cannot build up.
- Sound goes first: with a backlog the DSP worker leaves out pictures.

## 2. Modules of SOURCE and the choice for each

| File in `v3/` | What it does | Choice |
| --- | --- | --- |
| `js/vendor/webrtlsdr.js` | Driver for RTL2832U with R820T, R820T2 and R828D (Apache-2.0) | Reused unchanged, with licence and notice |
| `js/source-rtl.js` | `RtlSource` (USB reads, settings, watchdog) and `RtlUsb` (its remote control) | Reused, texts moved out (section 4) |
| `js/usb-worker.js`, `js/source-sim.js`, `js/sim-worker.js` | USB thread, interface of the sources, simulator thread | Reused unchanged |
| `js/engine.js`, `js/scene.js` | FFT, filters, resampler, simulator engine and its invented stations | Reused unchanged |
| `js/dsp-worker.js`, `js/audio-worklet.js` | Demodulation, spectra, meter, automatic filter width, playing | Reused unchanged |
| `js/stations-worker.js` | Searching, reading and storing station lists | Reused, texts became codes (section 4) |
| `data/library.csv`, `tools/` | Station library, builder, local web servers | Reused unchanged |
| `js/app.js` | Settings, tuning, connect flow, scanner, audio start, drawing loop | Split and adapted: `app/ui/state.js`, `receiver.js`, `audio.js`, `usb.js`, `scanner.js`, `memories.js` |
| `js/presets.js`, `js/bandplan.js`, `js/stations.js`, `js/autoscan.js`, `js/sound.js`, `js/log.js` | Presets, band plan, library list, autoscan, sound check, log | Data and logic adapted: `presets.js`, `bands.js`, `library.js`, `scanner.js`, `audio.js`, `log.js`, `diagnose.js` |
| `js/tft.js`, `js/rig.js`, `js/scope.js`, `js/mobile.js`, `css/ic.css`, `index.html`, `img/` | Drawing of an IC-R8600 panel | Replaced by the new interface |

## 3. Interfaces that the interface calls

**Page to DSP worker**: `params {p}`, `iqPort {port}`, `audioPort {port, rate}`, `reset {src}`, `visible {on}`, `ping`, `fit {id, kind, f, side}`.

`p` holds: `f` (Hz), `mode` (`lsb usb cw cwr am fm wfm`), `lo` and `hi` (filter edges, Hz), `pitch` (Hz), `agc` (`F M S OFF`), `rf` (0 to 1, simulator only), `sql`, `sqlDb` (dB SNR), `vol` (dB), `mute`, `nb` (0 to 2), `nr`, `nrLevel` (0 to 1), `notch`, `notchHz`, `bc` (automatic notch), `deemph` (50 or 75 µs), `stereo` (`B L R`, output channel), `scMid` and `scSpan` (view, Hz), `avg` (1 to 8), `audio`, `oor` (out of range).

**DSP worker to page**: `boot`, `pong`, `meter` (about 15 a second: dBm, SNR, squelch, overload, buffer), `spec` (about 20 a second: 1024 values in dBm for the view), `wide` (2048 values for the whole window), `fit` (measured width), `error`.

**Sources** (`SimSource` and `RtlUsb` have the same interface): `kind`, `rate`, `center`, `pending`, `start()`, `stop()`, `tune(Hz)`, `setRate(S/s)`, `ranges()`, `inRange(Hz)`, `halfUsable()`, `offset()`, `on('tuned' | 'lost' | 'error' | 'stats' | 'status')`. `RtlUsb` also has `open(device)`, `close()`, `setGain(dB or null)`, `setPpm(ppm)`, `setBiasTee(bool)`, `setDirect(bool)`, `setInflight(n)`.

**Ranges**: 24 to 1766 MHz for R820T, R820T2 and R828D, and 0.5 to 28.8 MHz more with direct sampling. The RTL-SDR Blog V4 has 0.5 to 1766 MHz. R820T and R820T2 answer the same over USB, so the app shows "R820T/R820T2".

## 4. Changes to reused files

| File in `app/` | Change | Why |
| --- | --- | --- |
| `js/source-rtl.js` | The Dutch explanations of USB errors at the end are gone. They are now in `ui/usb.js` and `text/nl.js`. The message of `UsbTimeout` is neutral | All text in one file. Nothing that talks to the dongle changed: the check "every setting sends the same commands as SOURCE" compares every write |
| `js/stations-worker.js` | Errors are codes (`importCols`, `importZipBad` and so on). The database is called `sdr-advanced-stations` | All text in one file. Both programs can run on the same address without mixing their lists |

New files next to the reused ones, for a dongle on a Raspberry Pi ([pi/README.md](../pi/README.md)):

| File in `app/` | What it does |
| --- | --- |
| `js/source-pi.js` | `RtlPi`: the same interface as `RtlUsb`, for the dongle of the computer that serves the page. Used only when that server marks the page |
| `js/pi-worker.js` | Receives the signal in its own thread and gives it to the DSP worker in the form of `usb-worker.js` |

`test/mock-usb.js` is based on the mock of SOURCE. New are the options `r828d` and `pid`, a recognisable serial number, and a log of all writes.

The simulated digital voice mode of SOURCE is not offered: it shows invented decoding and cannot decode a real signal.

## 5. Baseline: tests of SOURCE before any change

Run on 27 December 2026 on a copy of the commit above. Linux, headless Chrome for Testing 159.0.8154.112, Node.js.

| Test | Result |
| --- | --- |
| `v3/test/smoke.mjs` | Passed: 79 checks, 0 failed |
| `v3/test/autostart.test.sh` | Stopped at first, because `desktop-file-validate` cannot be installed here. With that one validation replaced by a stub, the rest passed. The validity of the `.desktop` file was not tested |
| `v3/test/get-mac.test.sh` | Not run: needs macOS |
| `v3/test/windows-command.test.py` | Not run: needs Windows |

## 6. Inventory of the screenshots

All 27 full-size pictures in `skysdr-images/images/gui/` were viewed. "SOURCE" says whether the existing code can drive it.

### Main window (01, 02, 03 packet burst, 04, 06, 09, 10 spectrum switch, 16, 17, 22, receiver-720)

| Part | Controls | SOURCE |
| --- | --- | --- |
| Top bar | Receive on or off, frequency with arrows, S-meter | Yes |
| | Tune and fine knobs with their step | Yes (one knob with a choice of steps) |
| | LSB, USB, CW, AM, NFM, WFM | Yes |
| | SAM, DSB, ISB, RAW | No |
| | DMR, P25, NXDN, D-STAR, YSF, M17, TETRA, FreeDV, DRM, DAB+, HD, ISDB-Tsb, CDR, analog TV | No |
| | Filter width list, width lock | Width yes, lock no |
| | Settings, volume, RF gain | Yes |
| | Noise blanker, noise reduction | Yes |
| | Buttons Maverick, Kondor, Tracker, Space | No (screens below) |
| | Clock, floating S-meter and VU meter | No |
| Band strip | Group (broadcast, amateur) and band buttons | Yes |
| Icon rail | Frequencies, source, radio, squelch, audio, decoders | All but decoders |
| Left deck | LCD, main tuning knob, steps, VFO A/B, A=B, lock | Yes |
| | RF gain, RF AGC, receive | Yes |
| | Record audio | No |
| | Span, waterfall speed, minimum, maximum, auto, peak | Yes |
| | 3D | New drawing, on data of SOURCE |
| Centre | Spectrum, waterfall, filter band, band names, frequency scale, zoom, speed, minimum, maximum, automatic range | Yes |
| | 3D surface | New drawing, on data of SOURCE |
| | View presets P1 to P3 | No |
| | Hint "known channel nearby" (04) | Partly: names in the spectrum from presets and memories |
| | RDS card with name, text and programme type (02) | No |
| | Call signs above the spectrum, overlays with CW and FT8 (22) | No |
| Right deck | Mode, filter width, AGC, noise reduction and depth, blanker, notch | Yes |
| | NR2, AI noise reduction, high-pass, second blanker | No |
| | AF gain, squelch, mute | Yes |
| | Equaliser, bass, treble, automatic frequency control | No |
| Bottom bar | Live, back 3, 5, 10 and 30 s, slider | Picture yes (new), sound no |
| | Record | No |
| Side panel (receiver-720) | Ranges, favourites, on air, RF input, device settings, filter | Yes, but no playing of IQ files |

### Text decoder window (05, 12, 13, 14 RTTY, 15, 18)

Tabs Decoded, Modes, Live Signals, Settings, Help; search; starred only; wideband scanner; a list of modes with options (CW and wide CW skimmer, RTTY, PSK31/63, JS8Call, Olivia, Contestia, Feld-Hell, MFSK16, DominoEX, Thor, APRS/AX.25, LoRa/Mesh, NAVTEX/SITOR, WEFAX, 2G ALE, ARDOP, HFDL, STANAG 4285, MIL-STD-188-110); per mode an explanation, frequencies with "Tune & Decode", and a sample; decoded signals with call signs, copy, save, pin and follow. SOURCE can only tune to the frequencies.

### Weak-signal window (03 Kondor)

Totals (countries, stations, farthest, uptime), latest heard, choice of FT8, FT4 and WSPR, channels with level, filters, search, history, reception map with zoom and layers, table of stations, time correction. SOURCE can only tune to the frequencies.

### Space weather window (07, 08, 11, 14 propagation)

Overview (bands to try, MUF, solar flux, Kp, X-rays, graphs, sources), globe (sky status, aurora, HF conditions, open bands, layers, time), bands and sky (band table, beacons, meteor showers). Nothing in SOURCE.

### Space operations and science windows (10 orbits, 19, 20, 21)

Satellite list with rise, peak and set, pass profile, polar plot, transponders, reminders, recording; orbits on the globe; deep space with Voyager and Doppler; hydrogen line with integration, baseline and export. Nothing in SOURCE besides tuning to 1420.4058 MHz.
