# SDR Advanced

A radio receiver in the browser for an RTL-SDR dongle, with a Dutch interface. Without a dongle it runs on a simulator with invented stations, which is labelled "SIMULATIE".

![Receiver with the simulator](docs/screenshots/receiver.png)

It is static HTML, CSS and JavaScript: no build step, no account, and nothing is loaded from the internet. The radio code comes from [sdr-radio-dashboard](https://github.com/SannyGrooves/sdr-radio-dashboard).

**Not yet tested with a real dongle.** Everything about USB was checked with a mock of the RTL2832U. The steps for the first test are in the [phase 1 report](reports/phase-1-report.md#needs-hardware-test).

## What it does

- Tunes from 24 to 1766 MHz, and from 0.5 to 28.8 MHz with direct sampling on dongles that support it. An RTL-SDR Blog V4 receives from 0.5 MHz without that setting.
- LSB, USB, CW, CW-R, AM, narrow FM and broadcast FM (mono), with filter, squelch, AGC, noise reduction, noise blanker and notch.
- Spectrum and waterfall that zoom and can be dragged, 60 seconds back in the picture, and a 3D view.
- Sample rate, gain, PPM, bias tee and direct sampling, with an explanation for each USB error.
- Presets, memories, band plan, 15,191 stations with search and schedule, your own station list, scanner and autoscan.
- Works with mouse, touch and keyboard, from phone to wide screen. Press `?` for the keys.
- "Diagnose kopiëren" copies browser, tuner, settings and recent errors, without the serial number of the dongle.

What is missing is in [missingfeatures.md](missingfeatures.md). Those controls are disabled and say "Nog niet beschikbaar".

## Install and start

Paste one line. It installs what is missing, starts SDR Advanced and opens the browser.

**Windows 10 / 11**, in PowerShell:

```
irm https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install-windows.ps1 | iex
```

**macOS**, in Terminal, and **Linux**, in a terminal:

```
bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install.sh)"
```

After that, start it with the **SDR Advanced** icon or by typing `sdr-advanced`. Stop it with `sdr-advanced stop`, update it with `sdr-advanced update`. Options, removing and what is changed on your computer: [installers/README.md](installers/README.md).

**Raspberry Pi or another Debian computer without a screen**: the dongle is in the Pi, and every device in the network opens the dashboard in its browser. On the Pi:

```
bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/pi/install.sh)"
```

It has a command line for SSH and for the browser: [pi/README.md](pi/README.md).

## Start without installing

You need Python 3.7 or newer, or Perl.

```
git clone https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard.git
cd SDR-Advanced-Radio-Dashboard
python3 app/tools/sdr-server.py --open
```

On Windows, type `python` instead of `python3`. With Perl: `perl app/tools/sdr-server.pl app 8765`, then open http://localhost:8765/.

Any other web server works too, as long as it serves the folder `app/` over `https://` or `http://localhost`. Opening `index.html` as a file does not work, and the page then explains why.

**With a dongle:** plug it in, click "Verbind" and choose it in the list. On Windows, install the WinUSB driver with Zadig first. On Linux, the kernel driver for television (`dvb_usb_rtl28xxu`) must not hold the dongle. The app explains this when connecting fails.

## Requirements

| | |
| --- | --- |
| Reception with a dongle | Chrome or Edge on a computer or Android. RTL2832U with R820T, R820T2 or R828D |
| Simulator | Also Firefox and Safari |
| 3D view | WebGL 2 |

## Checks

Node.js 20 or newer is needed for the checks, not for the app.

```
npm install
npx playwright install chromium firefox webkit
npm test
npm run soak
```

`npm test` runs all checks in every browser that is installed. Useful options are `-- --browser firefox`, `-- --only usb` and `-- --base http://localhost:8765/`, which tests the app on a server that is running already. `npm run soak` is the 10-minute run. GitHub Actions runs the checks on every push in Chromium, Firefox, WebKit and Edge. The 10-minute run is started there by hand. `npm run shots` makes the screenshots again. `npm run docs:images` makes the pictures for the manual, and `npm run docs` prints the PDFs from `docs/src/`.

## Current limits

- No recording, stereo, RDS or decoders.
- Going back in time works for the picture. The sound stays live.
- SSB and CW can be up to 27.5 Hz off at 125 MHz, and more at higher frequencies, because the tuner works in steps.
- Settings and memories stay in the browser that you use.
- The simulator needs a fairly fast computer. When it cannot keep up, the status line says "computer loopt achter".

## Documents

| | |
| --- | --- |
| [docs/manual.pdf](docs/manual.pdf) | Manual, in Dutch, with pictures |
| [docs/raspberry-pi-manual.pdf](docs/raspberry-pi-manual.pdf) | Installing on a Raspberry Pi, step by step, in Dutch |
| [docs/advanced-sdr-radio-architecture.pdf](docs/advanced-sdr-radio-architecture.pdf) | How it works, with diagrams |
| [installers/README.md](installers/README.md) | Installing, starting and removing |
| [pi/README.md](pi/README.md) | The radio on a Raspberry Pi, for every device in the network |
| [development.md](development.md) | Phases, decisions and risks |
| [reports/](reports/) | A report for each phase |
| [compatibility.md](compatibility.md) | Each check by browser and tuner |
| [bugreport.md](bugreport.md) | Bugs that were found and fixed |
| [missingfeatures.md](missingfeatures.md) | What does not work, and why |
| [Todo.md](Todo.md) | The work that is left |
| [docs/analysis.md](docs/analysis.md) | How the reused code works |

## Licences and sources

- `app/js/vendor/webrtlsdr.js` is under the Apache License 2.0. Its [licence](app/js/vendor/LICENSE-webrtlsdr.txt) and [notice](app/js/vendor/NOTICE-webrtlsdr.txt) are next to it.
- The short-wave list comes from EiBi, the airfields from OurAirports. The app names them below the list.
- SOURCE has no licence file, so none was added here.
- `skysdr-images/` holds screenshots of another program that were used as an example for the layout. The app does not use them and is not connected with that program.
