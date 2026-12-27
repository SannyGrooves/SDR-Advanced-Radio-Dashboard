# Phase 1 report: the GUI

**Status:** built and checked with the simulator and a mock dongle. Not yet tested with a real dongle.

Results of 27 December 2026, commit `9bf16b9` unless a section says otherwise. Numbers come from the runs named below.

## What was built

| Part | Content |
| --- | --- |
| 1. Shell | Top bar, band row, rail with 13 screens, controls on the right, phone and tablet layout, keyboard, dark theme, all text in `app/text/nl.js` |
| 2. Receiver | Tuning by digit, knob, wheel, dragging and typing; two VFOs; seven modes; filter; sound settings; S-meter; spectrum and waterfall; 60 seconds back in the picture |
| 3. RTL-SDR panel | Connect, disconnect, reconnect, all device settings, statistics, explanation of nine kinds of errors |
| 4. Lists | Presets, memories, station library with search and schedule, band plan, band and memory scan, priority, autoscan |
| 5. Other screens | Working: 3D spectrum, sound check, diagnosis. Laid out and labelled as not available: RDS, text decoders, weak signals, satellites, space weather. Their frequencies can be tuned |

The radio code was reused. The changes to it are in [docs/analysis.md](../docs/analysis.md).

## How it was tested

- `npm test`: 89 checks in Chromium and Edge, 34 in Firefox and WebKit. The difference is the checks that need WebUSB and the ones on signals, controls and screens, which run in Chromium and Edge.
- `npm run soak`: 10 minutes with the simulator and with the mock dongle at the same time.
- The mock dongle answers like an RTL2832U with its tuner, and gives test signals at known frequencies. It cannot show what a real dongle, driver, cable or antenna does.
- SOURCE was tested first. That baseline is in [docs/analysis.md](../docs/analysis.md#5-baseline-tests-of-source-before-any-change).

## Results

| Browser | Passed | Failed |
| --- | --- | --- |
| Chromium 153.0.8010.12 | 89 | 0 |
| Edge 159.0.4402.72 | 89 | 0 |
| Firefox 155.0 | 34 | 0 |
| WebKit 26.6 | 34 | 0 |

Every check is listed in [compatibility.md](../compatibility.md). The run is [number 52136811259 on GitHub Actions](https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/actions/runs/52136811259).

### The 10-minute run

| Measured | Simulator | Mock dongle |
| --- | --- | --- |
| Duration | 600 s | 600 s |
| Interruptions of the sound | 0 | 39 |
| Dropped blocks of 32 ms | Does not apply | 0 of 18752 |
| Spectra from the DSP | 20.8 per second | 15.4 per second |
| Pictures drawn | 20.9 per second | 15.5 per second |
| Lowest frame rate measured | 60 per second | 60 per second |
| Sound buffer, lowest and highest | 183 and 230 ms | 191 and 232 ms |
| JavaScript memory of the page after 90 s and at the end | 3.8 and 3.8 MB | 3.8 and 4 MB |
| Memory of both pages with their workers, after 90 s and at the end | 425 and 514 MB | 421 and 498 MB |
| Memory of both pages, every minute | 452, 441, 421, 445, 458, 468, 480, 490, 492, 504, 514 MB | 455, 410, 422, 446, 452, 470, 479, 489, 486, 504, 498 MB |
| Restarts of the DSP worker | 0 | 0 |

Result: passed. Both ran at once in headless Chromium on a virtual machine with 4 cores. Every 15 seconds the run tuned, zoomed and changed the screen. The 39 interruptions with the dongle match those 40 steps, with jumps of 20 to 45 MHz: the driver has to tune again, and SOURCE has them too.

The memory that the browser holds rose by about 80 to 90 MB for two pages, more slowly towards the end. To find out whether the app causes this, a separate run of 2 minutes measured the memory in use after a forced clean-up, for the page and each worker. That stayed level: 5.6 to 7 MB in the page, 14 to 18 MB in the DSP worker, and at most 2 MB in the others. This points to space that the browser keeps for itself and not to a leak in the app, but 2 minutes is short. A run of an hour with a real dongle (H17) has to confirm this.


The run used commit `599c79d`. After it only the styling of the status line changed (BUG-10).

### Fresh clone

Commit `9bf16b9` was cloned into an empty folder and started with `python3 app/tools/sdr-server.py`, as the README says. All 89 checks passed against that server in Chromium 159.0.8154.112, run suite by suite. The Perl server was started too and served the page.

## Bugs fixed

10 bugs, all described in [bugreport.md](../bugreport.md):

- [BUG-1](../bugreport.md#bug-1): In a browser without Web Workers, "Deze browser is te oud" was replaced by a general failure (fixed)
- [BUG-2](../bugreport.md#bug-2): On a phone, opening the controls pushed the tabs off the screen (fixed)
- [BUG-3](../bugreport.md#bug-3): With strong stations filling the view, the noise floor stood too high and the picture was too dark (fixed)
- [BUG-4](../bugreport.md#bug-4): At 768 and 1280 px, parts of the bar below the waterfall and some buttons were cut off (fixed)
- [BUG-5](../bugreport.md#bug-5): Zooming right after a large jump in frequency showed the old place (fixed)
- [BUG-6](../bugreport.md#bug-6): In Firefox, `index.html` opened as a file gave a dead screen without an explanation (fixed)
- [BUG-7](../bugreport.md#bug-7): At 768 px the label "Ruimteweer" was cut off (fixed)
- [BUG-8](../bugreport.md#bug-8): A key pressed right after typing a frequency was sometimes lost. It failed now and then on GitHub, in three browsers (fixed)
- [BUG-9](../bugreport.md#bug-9): On a slow computer a screen that opened for the first time was empty for a moment, and "Autoscan" could be clicked without a dongle (fixed)
- [BUG-10](../bugreport.md#bug-10): With a wide screen such as Satellieten open, the status line stopped in the middle of a word (fixed)

## Known problems

- No reception with a real dongle has been tried.
- SSB and CW are up to 27.5 Hz off at 125 MHz, see [missingfeatures.md](../missingfeatures.md#ssb-offset).
- A large jump in frequency gives a short gap in the sound of the dongle.
- On a slow or busy computer the simulator at its high rates can fall behind. The status line then says "computer loopt achter".
- The loop ran on the whole after building, not after each part.
- Safari itself was not tested. The WebKit of Playwright on Linux was.
- The frequencies on the screens for text, weak signals and satellites were not checked one by one against an official source.

## Needs hardware test

These checks passed with the mock only. Do them in Chrome or Edge with the dongle and an antenna. When one fails, click "Diagnose kopiëren" on the screen Diagnose and keep the text.

| Nr | Steps | Expected result |
| --- | --- | --- |
| H1 | Start the server as in the README. Click "Verbind" and choose the dongle | The label in the top bar changes from "SIMULATIE" to "RTL-SDR" with the tuner. The waterfall moves |
| H2 | Look at the panel RTL-SDR | The tuner matches the dongle. "Gemeten" is within 1 % of the sample rate |
| H3 | Click "FM-omroep" and tune to a strong local station | Clear sound within 2 seconds, on the right frequency |
| H4 | Tune to a station with a known frequency, choose USB, and move PPM until the tone is right | The station stands on its own frequency. The value stays after loading the page again |
| H5 | Choose every sample rate in turn, 10 seconds each | Sound comes back each time. "Gemiste blokken" stays at 0, or a warning appears at the highest rates |
| H6 | Move the gain from the lowest to the highest value and to automatic | The signal rises. "Overstuurd" stays near 0 % at a normal value |
| H7 | Pull out the dongle while it plays, wait 5 seconds, and put it back | A message appears and the simulator starts. The dongle comes back by itself |
| H8 | Click "Verbreek", then "Verbind" | Reception starts again without choosing the dongle again |
| H9 | Start another program that uses the dongle, then click "Verbind" | The app says that another program uses it. After closing that program, connecting works |
| H10 | Windows without WinUSB, or Linux with the television driver loaded: click "Verbind" | The app explains the driver, with steps |
| H11 | Open the app in a second tab and connect there | The first tab says that another tab took the dongle |
| H12 | Only with a multimeter and nothing connected to the antenna input: switch on "Bias-tee" | About 4.5 volts on the antenna input. 0 volts after switching off and after loading the page again |
| H13 | A dongle with direct sampling, such as the RTL-SDR Blog V3, and a long wire: switch on "Direct sampling (Q)" and tune to a short-wave station in the evening | The station can be heard in AM |
| H14 | RTL-SDR Blog V4: tune to 7.2 MHz without direct sampling | Short-wave stations are visible at the right frequency |
| H15 | Type 1800 MHz, and 10 MHz without direct sampling | The app refuses with an explanation. The sound of the dongle stops at the last valid place |
| H16 | Scan the band "Luchtvaart" or "PMR446" while there is traffic | The scanner stops on a signal and goes on after it |
| H17 | Let the dongle play for an hour | No growing delay, no drop-outs |
| H18 | The same with a dongle with an R828D, and one with USB id 0bda:2832 if you have them | As H1 to H3 |
| H19 | Android phone with an OTG cable and Chrome | As H1 to H3 |
