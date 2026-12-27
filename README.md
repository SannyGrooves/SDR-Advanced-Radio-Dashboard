# SDR Advanced

A radio receiver in the browser for an RTL-SDR dongle. It runs on Windows, macOS and Linux, or on a Raspberry Pi that shares its dongle with every device in your network. Without a dongle it runs on a simulator with invented stations, which is labelled "SIMULATIE".

![The receiver: spectrum, waterfall and controls](docs/images/ontvanger.jpg)

It is static HTML, CSS and JavaScript: no build step, no account, and the app loads nothing from the internet. The radio code comes from [sdr-radio-dashboard](https://github.com/SannyGrooves/sdr-radio-dashboard). The interface is in Dutch; this page gives the Dutch label of a control in **bold**.

**Not yet tested with a real dongle or on a real Raspberry Pi.** Reception was checked with a simulated dongle. The steps for the first test are in the [phase 1 report](reports/phase-1-report.md#needs-hardware-test).

**On this page:** [Install and start](#install-and-start) ([Windows](#windows-10-and-11), [macOS](#macos), [Linux](#linux), [Raspberry Pi](#raspberry-pi)) · [Connect the dongle](#connect-the-dongle) · [Features](#features) · [Settings](#settings) · [What does not work yet](#what-does-not-work-yet) · [Documents](#documents)

## Install and start

| Your situation | Use |
| --- | --- |
| The dongle is in the computer you listen on | [Windows](#windows-10-and-11), [macOS](#macos) or [Linux](#linux) |
| The dongle is in a Raspberry Pi, and you listen on a phone, tablet or computer | [Raspberry Pi](#raspberry-pi) |
| You only want to look around | Any of them. The simulator also works in Firefox and Safari |

Each installer is one line to paste; for Windows there is also a program to double-click. Use your normal user, without `sudo` or "Run as administrator"; it asks for a password when it needs one. Paste the same line again to update.

The receiver looks the same on every system, because it runs in the browser. The pictures on this page were made on Linux, with the simulator or a simulated dongle.

### Windows 10 and 11

**Without installing:** download [SDR-Advanced.exe](https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/releases/download/windows/SDR-Advanced.exe) and double-click it. The browser opens with the receiver; keep the black window open while you listen, and close it to stop. The program is not signed, so Windows may say "Windows protected your PC": choose **More info**, then **Run anyway**. For a dongle you need the WinUSB driver once, see step 3 below. To update, download it again.

**With an icon, the `sdr-advanced` command and help with the driver:**

1. Plug in the RTL-SDR.
2. Open **PowerShell** from the Start menu, paste this line and press Enter:

   ```powershell
   irm https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install-windows.ps1 | iex
   ```

3. If the dongle does not have the WinUSB driver yet, the installer offers to open Zadig. Answer `y`. In Zadig, choose **Bulk-In, Interface (Interface 0)**, check that **WinUSB** is on the right of the arrow, and click **Replace Driver**. Then unplug the dongle and plug it in again.
4. The browser opens with the receiver. [Connect the dongle](#connect-the-dongle).

The installer adds Python if it is missing. Edge is already part of Windows and works with the dongle.

If the driver is not right, the app shows these steps:

<img src="docs/images/dongle-geen-toegang-windows.jpg" width="440" alt="The app on Windows when it cannot open the dongle: install the WinUSB driver with Zadig">

### macOS

1. Open **Terminal**, paste this line and press Enter:

   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install.sh)"
   ```

2. If you have no Chrome, Edge, Brave or Chromium, the installer offers Google Chrome. Safari and Firefox cannot use the dongle.
3. Plug in the RTL-SDR. If macOS asks whether the accessory may connect, choose **Allow**.
4. The browser opens with the receiver. [Connect the dongle](#connect-the-dongle).

A Mac needs no driver. If the dongle cannot be opened, the app shows these steps:

<img src="docs/images/dongle-geen-toegang-mac.jpg" width="440" alt="The app on a Mac when it cannot open the dongle: allow the accessory, use a plain USB adapter, close other SDR programs">

### Linux

1. Open a terminal, paste this line and press Enter:

   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install.sh)"
   ```

2. Enter your password when it asks. The installer gives you access to the dongle and switches off the television driver, which would otherwise hold it.
3. Plug in the RTL-SDR. If it was plugged in already, unplug it and plug it in again.
4. The browser opens with the receiver. [Connect the dongle](#connect-the-dongle).

It installs missing packages with apt, dnf, zypper or pacman, and offers Chrome or Chromium if you have no suitable browser. On NixOS it prints the lines for your configuration instead.

If the dongle cannot be opened, the app shows these steps:

<img src="docs/images/dongle-geen-toegang.jpg" width="440" alt="The app on Linux when it cannot open the dongle: switch off the television driver and give access">

### Start, stop, update and remove

On Windows, macOS and Linux, click the **SDR Advanced** icon, or type a command:

| Command | |
| --- | --- |
| `sdr-advanced` | start and open the browser |
| `sdr-advanced stop` | stop |
| `sdr-advanced status` | show whether it runs, and where |
| `sdr-advanced update` | install the latest version |
| `sdr-advanced uninstall` | remove it |

It runs on http://localhost:8865/, for this computer only. If the command is not found, open a new window. All options and what is changed on your computer: [installers/README.md](installers/README.md).

### Raspberry Pi

The dongle is in the Pi, and every phone, tablet and computer in your network opens the receiver in its browser, including Firefox and Safari. The Pi needs no screen. Raspberry Pi OS, Debian 12 and 13, and Ubuntu are supported.

| On a computer | Login | On a phone |
| --- | --- | --- |
| <img src="docs/images/pi-ontvanger.jpg" width="520" alt="The receiver of the Raspberry Pi on a computer"> | <img src="docs/images/pi-inloggen.jpg" width="170" alt="Login page of the Raspberry Pi"> | <img src="docs/images/pi-telefoon.jpg" width="170" alt="The receiver of the Raspberry Pi on a phone"> |

**Is your Pi still empty?** Put Raspberry Pi OS on an SD card with [Raspberry Pi Imager](https://www.raspberrypi.com/software/). In its settings, enter the hostname `sdr`, a user name with a password, and enable SSH. The [Raspberry Pi manual](docs/raspberry-pi-manual.pdf) (Dutch) shows each step.

1. Plug the RTL-SDR into the Pi, and connect the Pi to your router, preferably with a cable.
2. On your computer, open PowerShell or a terminal and log in to the Pi with your own user name:

   ```bash
   ssh yourname@sdr.local
   ```

3. Paste this line there, so on the Pi, and press Enter:

   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/pi/install.sh)"
   ```

4. Write down the address and the password at the end. **The password is shown only once.**
5. Open that address on any device in the same network, for example `https://192.168.1.20:8443/`. The browser warns once about the certificate, because the Pi made it itself. Choose to go on, and log in.
6. Click the power button at the top left for sound.

The radio starts with the Pi and keeps running when you close SSH. By default 4 devices can listen at the same time, or 2 on a Pi 3 or older. They share one radio: when someone tunes, everyone hears the new station. Volume and picture belong to each device.

You can also control it with commands, in the panel **Opdracht** or over SSH with `server-cli.sh`:

<img src="docs/images/raspberry-pi.jpg" width="720" alt="The panel Opdracht with the commands 100 wfm, squelch off, gain 30 and status">

| Command | |
| --- | --- |
| `tune 100.6 wfm`, or `100.6` | tune, with or without a mode |
| `squelch 10`, `gain 30`, `gain auto` | squelch and gain in dB |
| `rate 1.024` | halves the network traffic, for when the sound stutters |
| `status`, `clients` | how it is doing, and who listens |
| `password` | a new password, only over SSH |

Use it in your own network, and do not open its port to the internet. More commands, more listeners, another port and removing: [pi/README.md](pi/README.md).

### Without installing

You need Python 3.7 or newer, or Perl.

```bash
git clone https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard.git
cd SDR-Advanced-Radio-Dashboard
python3 app/tools/sdr-server.py --open
```

On Windows, type `python` instead of `python3`. With Perl: `perl app/tools/sdr-server.pl app 8765`, then open http://localhost:8765/.

Any other web server works too, as long as it serves the folder `app/` over `https://` or `http://localhost`. Opening `index.html` as a file does not work, and the page then explains why.

## Connect the dongle

This is for Windows, macOS and Linux. On a Raspberry Pi the dongle connects by itself.

1. Close other SDR programs. Only one program at a time can use the dongle.
2. Click **Verbind** at the top right, choose the dongle in the window of the browser and confirm.
3. Click **FM-omroep** and tune to a strong station.

The next time the app connects by itself. If it cannot, it explains what to do on your system.

![Connected to a dongle, simulated here, with the RTL-SDR panel open](docs/images/dongle-ontvangst.jpg)

### Requirements

| | |
| --- | --- |
| Dongle | RTL2832U with tuner R820T, R820T2 or R828D, such as the RTL-SDR Blog V3 and V4 |
| Reception with the dongle in your own device | Chrome or Edge on a computer or Android. Android also needs a USB OTG adapter and the app on an `https://` address |
| Simulator, or listening through a Raspberry Pi | Also Firefox and Safari |
| 3D view | WebGL 2 |

## Features

- **Reception** from 24 to 1766 MHz, and from 0.5 to 28.8 MHz with direct sampling on dongles that support it. An RTL-SDR Blog V4 receives from 0.5 MHz without that setting.
- **Modes:** LSB, USB, CW, CW-R, AM, narrow FM and broadcast FM (mono).
- **Tuning** with the knob, the digits, the spectrum, the keyboard or by typing a frequency, with two VFOs and a lock.
- **Works with** mouse, touch and keyboard, from phone to wide screen.

### Spectrum and waterfall

Click to tune, drag the edges of the filter, and zoom with Ctrl and the scroll wheel or with two fingers. The bar at the bottom goes back up to 60 seconds in the picture; the sound stays live. Press `D` for the 3D view.

| 60 seconds back | 3D view |
| --- | --- |
| <img src="docs/images/terugkijken.jpg" width="430" alt="The waterfall 10 seconds back"> | <img src="docs/images/3d-spectrum.jpg" width="430" alt="The 3D spectrum"> |

### Stations, presets, memories and band plan

The library (**Zenders**) searches 15,191 stations by name, country or frequency, and shows which ones should be on the air now according to their schedule. You can add your own list as CSV, ZIP, DBF or XLSX.

![The station library next to the spectrum](docs/images/zenders.jpg)

| Presets | Memories (**Geheugen**) | Band plan |
| --- | --- | --- |
| 208 known frequencies in 10 groups | Your own stations, with mode and filter | The Netherlands and Europe |
| <img src="docs/images/presets.jpg" width="270" alt="The presets panel"> | <img src="docs/images/geheugens.jpg" width="270" alt="The memories panel"> | <img src="docs/images/bandplan.jpg" width="270" alt="The band plan panel"> |

### Scanner, frequency entry and keys

The scanner searches a band or your memories, stops on a signal and goes on after 3.5 seconds of silence. Autoscan saves every station it finds, and needs a dongle. Press `F` to type a frequency and `?` for all keys.

| Scanner | Frequency entry | Keys |
| --- | --- | --- |
| <img src="docs/images/scanner.jpg" width="270" alt="The scanner on a signal at 145.550 MHz"> | <img src="docs/images/frequentie.jpg" width="270" alt="Typing 7135 lsb"> | <img src="docs/images/sneltoetsen.jpg" width="270" alt="List of keyboard shortcuts"> |

### Phone and tablet

| Receiver | Controls (**Bediening**) | More (**Meer**) | Tablet |
| --- | --- | --- | --- |
| <img src="docs/images/telefoon.jpg" width="190" alt="The receiver on a phone"> | <img src="docs/images/telefoon-bediening.jpg" width="190" alt="The controls on a phone"> | <img src="docs/images/telefoon-meer.jpg" width="190" alt="The other panels on a phone"> | <img src="docs/images/tablet.jpg" width="260" alt="The receiver on a tablet"> |

The desktop installation can only be opened on the computer itself. To listen on a phone, use a [Raspberry Pi](#raspberry-pi).

## Settings

### Receiver

These controls are on the right of the screen, or under **Bediening** on a phone.

<table>
<tr><td width="270" valign="top"><img src="docs/images/bediening.jpg" width="250" alt="The receiver controls"></td><td valign="top">

- **Afstemmen**: Tuning knob, step, VFO A and B, and **Vergrendel** (lock)
- **Modus**: LSB, USB, CW, CW-R, AM, NFM or WFM
- **Filter**: Wide, normal or narrow, or your own width. **Breedte automatisch** measures the signal
- **Volume**, **Uitvoer**: Volume, and the left speaker, the right one or both
- **Squelch**, **Drempel**: Silence when there is no signal, and its threshold
- **Tunerversterking**: Gain of the dongle, automatic or 0 to 49.6 dB. With the simulator, the strength of its signals is here
- **AGC**: How fast the automatic volume reacts: fast, normal, slow or off
- **Ruisonderdrukking**, **Sterkte**: Noise reduction and its strength
- **Stoorpulsen (NB)**: Noise blanker for clicks, off, 1 or 2
- **Fluittonen automatisch weg**: Removes whistles by itself
- **Notchfilter**, **Notch op**: Removes one whistle, at the frequency you set
- **De-emphasis (FM)**: 50 µs for Europe, 75 µs for North America

</td></tr>
</table>

### RTL-SDR dongle

These settings are in the panel **RTL-SDR**.

<table>
<tr><td width="270" valign="top"><img src="docs/images/dongle.jpg" width="250" alt="The RTL-SDR panel"></td><td valign="top">

- **Samplerate**: How much of the band the dongle receives at once: 0.25 to 3.2 MS/s, normally 2.048. Above 2.4 the dongle can lose samples
- **Tunerversterking**: Gain. Lower it when **Overstuurd** (overload) stays well above 0 %
- **PPM-correctie**: Corrects the frequency of the dongle, -150 to +150 ppm
- **Bias-tee**: Puts voltage on the antenna input, for an amplifier or active antenna that needs it. An antenna that shorts it can damage the dongle. It is off again at every start
- **Direct sampling (Q)**: Short wave, 0.5 to 28.8 MHz, on dongles such as the Blog V3. A Blog V4 does not need it
- **Naast de middenpiek afstemmen**: Keeps the peak in the middle of the received band out of your signal. Leave it on
- **USB-leesopdrachten**: Number of USB reads at a time, 4 to 16. Not on a Raspberry Pi
- **Simulatie: Samplerate**: Bandwidth of the simulator

</td></tr>
</table>

### Picture

These settings are in the panel **Beeld**.

<table>
<tr><td width="270" valign="top"><img src="docs/images/beeld.jpg" width="250" alt="The picture panel"></td><td valign="top">

- **Breedte**: How much of the band you see
- **Frequentie in het midden houden**: Keeps your frequency in the middle
- **3D-spectrum**: The last seconds as a landscape
- **Niveau**: Automatic, or your own bottom and top in dBm
- **Middeling**: Makes the line smoother
- **Pieken vasthouden**: Keeps the highest values, useful for short signals
- **Waterval**: Speed and colours of the waterfall
- **Banden onder de schaal**: Colours of the band plan below the scale
- **Namen in het spectrum**: Station names in the spectrum

</td></tr>
</table>

### Sound check and diagnosis

<table>
<tr><td width="270" valign="top"><img src="docs/images/diagnose.jpg" width="250" alt="The diagnosis panel"></td><td valign="top">

The panel **Diagnose** tells why there is no sound, plays a test tone and shows what your browser supports.

**Diagnose kopiëren** copies browser, tuner, settings and recent errors, so that you can paste them in a bug report. The serial number of the dongle and your memories are left out, and nothing is sent.

</td></tr>
</table>

Settings and memories stay in the browser that you use. On a Raspberry Pi, the frequency, mode, filter, squelch and dongle settings are shared by all devices.

## What does not work yet

These controls are visible but disabled, and say "Nog niet beschikbaar" (not available yet):

- recording, FM stereo and RDS;
- text decoders such as APRS, RTTY, AIS and ADS-B, and weak signals such as FT8 and WSPR;
- satellite passes, Doppler correction and space weather data;
- DMR, DAB+ and DRM, and receivers other than the RTL-SDR.

On the screens for text, weak signals and satellites, the frequency buttons do work: you see and hear the signal, but it is not decoded.

| Text decoders | Weak signals |
| --- | --- |
| <img src="docs/images/tekstdecoders.jpg" width="430" alt="Text decoders, disabled, with frequencies to tune to"> | <img src="docs/images/zwakke-signalen.jpg" width="430" alt="Weak signals, disabled, with frequencies to tune to"> |
| **Satellites** | **Space weather** |
| <img src="docs/images/satellieten.jpg" width="430" alt="Satellites, without passes"> | <img src="docs/images/ruimteweer.jpg" width="430" alt="Space weather, without numbers"> |

The full list with reasons is in [missingfeatures.md](missingfeatures.md). Other limits:

- SSB and CW can be up to 27.5 Hz off at 125 MHz, and more at higher frequencies, because the tuner works in steps.
- The simulator needs a fairly fast computer. When it cannot keep up, the status line says "computer loopt achter".

## Checks

Node.js 20 or newer is needed for the checks, not for the app.

```
npm install
npx playwright install chromium firefox webkit
npm test
npm run soak
```

`npm test` runs all checks in every browser that is installed. Useful options are `-- --browser firefox`, `-- --only usb` and `-- --base http://localhost:8765/`, which tests the app on a server that is running already. `npm run soak` is the 10-minute run. GitHub Actions runs the checks on every push in Chromium, Firefox, WebKit and Edge. The 10-minute run is started there by hand. `npm run shots` makes the screenshots again. `npm run docs:images` makes the pictures for the manual, and `npm run docs` prints the PDFs from `docs/src/`.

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
- sdr-radio-dashboard has no licence file, so none was added here.
- `skysdr-images/` holds screenshots of another program that were used as an example for the layout. The app does not use them and is not connected with that program.
