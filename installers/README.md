# Installers

One line installs SDR Advanced and starts it. Paste it again to update.

| System | Install and start |
|---|---|
| Windows 10 / 11, in PowerShell | `irm https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install-windows.ps1 \| iex` |
| macOS, in Terminal | `bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install.sh)"` |
| Linux, in a terminal | the same line as macOS |

For Windows there is also [SDR-Advanced.exe](https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/releases/download/windows/SDR-Advanced.exe): one program with the whole app in it. Double-click it to start and close its window to stop. It installs nothing, needs no Python, and uses the same port, so your settings are the same as with the installed version. Options: `--port N`, `--no-browser`, `--version`. It does not set up the driver of the dongle.

With a downloaded copy of the repo: double-click `install-windows.bat` or `install-mac.command`, or run `bash installers/install.sh`. macOS may refuse to open a downloaded `install-mac.command`; the line for Terminal does not have that problem.

For a Raspberry Pi without a screen, that shares its dongle with other devices, use [pi/install.sh](../pi/README.md).

Use your normal user, without `sudo` or "Run as administrator". The installer asks for your password when it needs it.

## Start it later

Click **SDR Advanced** in the Start menu or on the desktop (Windows), in `~/Applications` or Spotlight (macOS), or in the applications menu (Linux). Or type:

| System | Command |
|---|---|
| PowerShell or Command Prompt | `sdr-advanced` |
| Mac Terminal, Linux terminal | `sdr-advanced`, or `~/.local/bin/sdr-advanced` in a window that was open before the installation |

| Command | |
|---|---|
| `sdr-advanced` | start and open the browser. Options: `--port N`, `--no-browser` |
| `sdr-advanced stop` | stop the server |
| `sdr-advanced status` | show whether it runs, and where |
| `sdr-advanced update` | install the latest version |
| `sdr-advanced uninstall` | remove it |

It runs on http://localhost:8865/, for this computer only. The older dashboard has the command `sdr-console` and port 8765, so both can be installed. Your settings, memories and stations are in the browser and belong to that address: with another `--port` you start with empty ones.

## What the installer does

| | Windows | macOS | Linux |
|---|---|---|---|
| Web server | installs Python for your user if it is missing | uses Perl, which is part of macOS | uses Python or Perl; installs Python if both are missing |
| Browser with WebUSB | Edge is part of Windows | offers Google Chrome if there is none | offers Google Chrome or Chromium if there is none |
| Dongle | offers Zadig if the WinUSB driver is missing | nothing needed | USB permission, and switches off the television driver |
| Program | `%LOCALAPPDATA%\Programs\SDR-Advanced` | `~/Library/Application Support/SDR-Advanced` | `~/.local/share/sdr-advanced` |

**Windows:** replacing the driver needs your click on "Replace Driver" in Zadig. Plug the dongle in before you install, or run the installer again later.

**Linux:** packages are installed with apt, dnf, zypper or pacman. On NixOS the installer prints the lines for your configuration instead of changing the system.

## Options

| | Windows | macOS and Linux |
|---|---|---|
| Ask no questions | `-Yes` (skips Zadig) | `--yes` |
| Do not start it | `-NoStart` | `--no-start` |
| Do not open the browser | `-NoBrowser` | `--no-browser` |
| Do not install a browser | | `--no-chrome` |
| Leave the driver or the system alone | `-NoDriver` | `--no-sudo` |
| Remove SDR Advanced | `-Uninstall` | `--uninstall` |

With the pasted line on macOS and Linux, put a word before the options: `bash -c "$(curl ...)" sdr --yes`. On Windows: `& ([scriptblock]::Create((irm https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install-windows.ps1))) -Yes`

Removing leaves Python and the browser in place.

## SDR-Advanced.exe

The source is in `windows-exe/`. With Go installed, `bash installers/windows-exe/build.sh` builds it on any system. GitHub Actions builds it when the app changes, tries it on Windows, and on `main` replaces the download in the release `windows`. It is not signed, so Windows warns about it the first time.

## Tests

`test/` installs for real and removes it again. GitHub Actions runs it on Windows, macOS and Ubuntu, and in empty Ubuntu, Debian, Fedora, Arch and openSUSE containers. No test uses a real dongle.
