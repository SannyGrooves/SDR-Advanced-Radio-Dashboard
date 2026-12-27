# Compatibility

Every check by browser and by tuner. Browser results come from [GitHub Actions run 52136811259](https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/actions/runs/52136811259) of 27 December 2026, commit `9bf16b9`, on Linux.

| Browser | Version | Checks | Failed |
| --- | --- | --- | --- |
| Chromium | 153.0.8010.12 | 89 | 0 |
| Edge | 159.0.4402.72 | 89 | 0 |
| Firefox | 155.0 | 34 | 0 |
| WebKit | 26.6 | 34 | 0 |

**Passed**: ran and gave the expected result. **Mock only**: passed with a mock of the dongle, not with a real one. **Not tested**: the check did not run in that browser. Checks on controls, screens and signals run in Chromium and Edge, because the DSP code is the same everywhere.

WebKit is the engine of Safari. Safari itself, Android, iPhone, Windows and macOS were not tested.

## A. Browser

| Check | Chromium | Edge | Firefox | WebKit |
| --- | --- | --- | --- | --- |
| browser: the app starts, the simulator runs and the sound plays | Passed | Passed | Passed | Passed |
| browser: everything the page loads comes from app/ on its own server | Passed | Passed | Passed | Passed |
| browser: without WebUSB: a clear message, and the simulator goes on | Passed | Passed | Passed | Passed |
| browser: not a secure context: explains https and localhost | Passed | Passed | Passed | Passed |
| browser: without AudioWorklet: the fallback plays | Passed | Passed | Passed | Passed |
| browser: without WebGL 2: 3D is off with the reason, the rest works | Passed | Passed | Passed | Passed |
| browser: without Web Audio: a message, the picture works | Passed | Passed | Passed | Passed |
| browser: without Web Workers: a message instead of an empty screen | Passed | Passed | Passed | Passed |
| browser: without localStorage: works, and says that nothing is kept | Passed | Passed | Passed | Passed |
| browser: opened as a file: explains how to start | Passed | Passed | Passed | Passed |
| browser: the DSP worker is replaced when it stops | Passed | Passed | Passed | Passed |

## B. RTL-SDR over WebUSB, with the mock dongle

| Check | Chromium | Edge | Firefox | WebKit |
| --- | --- | --- | --- | --- |
| usb: connects with rtl (0bda:2838) | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: connects with rtl,pid:2832 (0bda:2832) | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: connects with r828d (0bda:2838) | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: connects with v4 (0bda:2838) | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: connects with v4,pid:2832 (0bda:2832) | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: disconnect goes back to the simulator, connect works again | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: unplugged during reception: simulator, message, and it comes back by itself | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: no more samples: noticed within seconds, connects again | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: permission denied by the system: explains the driver | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: the user cancels the choice: no error | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: in use by another program: says so | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: the dongle does not answer: timeout with steps | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: a tuner that is not supported: says which are | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: no USB in a worker: works on the page | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: stalls and babble are repaired | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: a second tab takes the dongle, the first one says so | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: connects by itself on the next visit | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: outside the range of the tuner: refused with an explanation, also for the dongle | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: V4: short wave without direct sampling | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: settings arrive in the dongle | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: every setting sends the same commands as SOURCE: R820T/R820T2 | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: every setting sends the same commands as SOURCE: R828D | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |
| usb: every setting sends the same commands as SOURCE: RTL-SDR Blog V4 | Mock only | Mock only | Not possible: no WebUSB | Not possible: no WebUSB |

## C. Integration

| Check | Chromium | Edge | Firefox | WebKit |
| --- | --- | --- | --- | --- |
| static: every import exists and has the name that is asked for | Passed | Passed | Passed | Passed |
| static: every text exists in Dutch and none is left over | Passed | Passed | Passed | Passed |
| static: the interface has no text outside the language file | Passed | Passed | Passed | Passed |
| static: the app does not use reference/, a CDN or the name or pictures of SkySDR | Passed | Passed | Passed | Passed |
| static: reused files are those of SOURCE, except the ones named in docs/analysis.md | Passed | Passed | Passed | Passed |
| static: reference/ is the commit named in its README | Passed | Passed | Passed | Passed |
| static: presets, bands and frequency lists have valid values | Passed | Passed | Passed | Passed |
| static: the DSP code finds a tone at the right frequency (FFT, without a browser) | Passed | Passed | Passed | Passed |
| controls: modes and filters send the filter edges of SOURCE in Hz | Passed | Passed | Not tested | Not tested |
| controls: all sound settings arrive in the DSP worker with the right unit | Passed | Passed | Not tested | Not tested |
| controls: tuning: steps, VFO, lock, bands, frequency entry | Passed | Passed | Not tested | Not tested |
| controls: the view: zoom, span, levels, palette, following | Passed | Passed | Not tested | Not tested |
| controls: every control that is on, works without an error | Passed | Passed | Not tested | Not tested |
| controls: what does not work yet is disabled and says so | Passed | Passed | Not tested | Not tested |
| controls: settings are kept, and mute and power are not | Passed | Passed | Not tested | Not tested |
| controls: damaged settings do not stop the app | Passed | Passed | Not tested | Not tested |
| controls: Diagnose kopiëren: browser, tuner, settings and errors, without the serial number | Passed | Passed | Not tested | Not tested |
| controls: sound check: names what stops the sound, and repairs it | Passed | Passed | Not tested | Not tested |
| stations: presets of every group tune in Hz with their mode | Passed | Passed | Passed | Passed |
| stations: the band plan tunes to the band | Passed | Passed | Passed | Passed |
| stations: memories: store, name, recall, rename, remove, kept | Passed | Passed | Passed | Passed |
| stations: the library: count, search, on the air, tuning, keyboard | Passed | Passed | Passed | Passed |
| stations: the library reads a CSV list, keeps it, refuses wrong files and removes it | Passed | Passed | Passed | Passed |
| stations: band scan: stops on a signal, fits the filter, goes on, stops | Passed | Passed | Not tested | Not tested |
| stations: memory scan and priority | Passed | Passed | Not tested | Not tested |
| stations: autoscan stores each station once, needs the dongle, and never stores the simulation | Passed | Passed | Not tested | Not tested |
| screens: a screen is filled as soon as it opens | Passed | Passed | Not tested | Not tested |
| screens: 3D: draws the signals, and a click still tunes to the right frequency | Passed | Passed | Not tested | Not tested |
| screens: playing back shows the old picture, the sound stays live, Live returns | Passed | Passed | Not tested | Not tested |
| screens: the history stays below 61 seconds | Passed | Passed | Not tested | Not tested |
| screens: the frequencies in the decoder and satellite screens tune, and those out of range are off | Passed | Passed | Not tested | Not tested |
| screens: space weather and RDS show no numbers | Passed | Passed | Not tested | Not tested |

## D. Signal and performance

| Check | Chromium | Edge | Firefox | WebKit |
| --- | --- | --- | --- | --- |
| signal: the peak is at the right frequency, at every zoom | Passed | Passed | Not tested | Not tested |
| signal: wfm at 100 MHz gives a tone of 1000 Hz | Passed | Passed | Not tested | Not tested |
| signal: wfm at 100.3 MHz gives a tone of 440 Hz | Passed | Passed | Not tested | Not tested |
| signal: am at 125 MHz gives a tone of 400 Hz | Passed | Passed | Not tested | Not tested |
| signal: fm at 145.5 MHz gives a tone of 800 Hz | Passed | Passed | Not tested | Not tested |
| signal: usb at 124.999 MHz gives a tone of 1000 Hz | Passed | Passed | Not tested | Not tested |
| signal: lsb at 125.001 MHz gives a tone of 1000 Hz | Passed | Passed | Not tested | Not tested |
| signal: cw at 125 MHz gives a tone of 600 Hz | Passed | Passed | Not tested | Not tested |
| signal: cwr at 125 MHz gives a tone of 600 Hz | Passed | Passed | Not tested | Not tested |
| signal: am at 7.29 MHz with direct sampling gives a tone of 600 Hz | Passed | Passed | Not tested | Not tested |
| signal: squelch, mute, notch and volume change the sound | Passed | Passed | Not tested | Not tested |
| signal: the meter follows the signal and the simulator has the same messages as the dongle | Passed | Passed | Not tested | Not tested |
| signal: 30 seconds of simulator: no drop-outs, a steady buffer, enough pictures | Passed | Passed | Not tested | Not tested |
| soak: 10 minutes with simulator and mock dongle | Passed | Not tested | Not tested | Not tested |

## E. Layout and input

| Check | Chromium | Edge | Firefox | WebKit |
| --- | --- | --- | --- | --- |
| layout: 390 px: nothing overlaps, is cut off or scrolls by accident | Passed | Passed | Passed | Passed |
| layout: 768 px: nothing overlaps, is cut off or scrolls by accident | Passed | Passed | Passed | Passed |
| layout: 1280 px: nothing overlaps, is cut off or scrolls by accident | Passed | Passed | Passed | Passed |
| layout: 1920 px: nothing overlaps, is cut off or scrolls by accident | Passed | Passed | Passed | Passed |
| layout: long texts and extreme values fit too | Passed | Passed | Passed | Passed |
| layout: turning the screen and changing the size | Passed | Passed | Passed | Passed |
| layout: mouse: click tunes, dragging the filter and its edge, the wheel | Passed | Passed | Passed | Passed |
| layout: touch: tap, drag and pinch | Passed | Passed | Passed | Passed |
| layout: keyboard: a key right after the frequency entry closes is not lost | Passed | Passed | Passed | Passed |
| layout: keyboard: every shortcut, and Tab reaches the controls | Passed | Passed | Passed | Passed |

## By tuner

All in Chromium and Edge, with the mock dongle. **No real dongle was tested.** Over USB, R820T and R820T2 give the same answer, so they share a column.

| Check | R820T / R820T2 | R828D | RTL-SDR Blog V4 (R828D) | E4000, FC0012, FC0013, FC2580 |
| --- | --- | --- | --- | --- |
| Connects, USB id 0bda:2838 | Mock only | Mock only | Mock only | Refused with an explanation (E4000 mock only) |
| Connects, USB id 0bda:2832 | Mock only | Not tested | Mock only | Not tested |
| Every sample rate, gain, PPM, bias tee and direct sampling setting, and tuning: same commands as SOURCE | Mock only | Mock only | Mock only | Not supported |
| Settings arrive in the dongle | Mock only | Not tested | Not tested | Not supported |
| Disconnect, reconnect, unplug, no answer, second tab | Mock only | Not tested | Not tested | Not supported |
| Access denied, in use by another program | Mock only | Not tested | Not tested | Not supported |
| Out of range refused | Mock only | Not tested | Range from 0.5 MHz: mock only | Not supported |
| Sound of every mode, peak at the right frequency | Mock only | Sound at 100 MHz: mock only | Sound at 100 MHz: mock only | Not supported |
| Short wave | With direct sampling: mock only | Not tested | Without direct sampling: mock only | Not supported |
| Real reception | Not tested | Not tested | Not tested | Not supported |

The steps for a real dongle are in the [phase 1 report](reports/phase-1-report.md#needs-hardware-test).
