# SDR Advanced on a Raspberry Pi

The RTL-SDR is plugged into the Pi. The Pi needs no screen: every phone, tablet or computer in the network opens the dashboard in its browser, after a login. It works on Raspberry Pi OS, Debian 12 and 13, and Ubuntu, on ARM and on a PC.

**Not yet tested on a real Pi or with a real dongle.** The service was tested with a simulated dongle, and the installer in Debian 12 and 13 on 64-bit ARM and on a PC.

## Install

On the Pi, over SSH, as your normal user:

```
bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/pi/install.sh)"
```

It ends with the address of the dashboard, such as `https://192.168.1.20:8443/`, and a password. The password is shown once. [docs/raspberry-pi-manual.pdf](../docs/raspberry-pi-manual.pdf) explains every step in Dutch, starting with an empty SD card. Run the same line again to update; the settings, password and port stay.

The browser warns the first time that it does not know the certificate. The Pi made that certificate itself, so nobody else vouches for it. Choose to go on. Without https, browsers do not offer the best sound method, and the password would cross the network readable.

## The command line

Over SSH, type `server-cli.sh`. It stays open when the SSH connection ends: type `server-cli.sh` again, on any computer, and the same screen is back. `exit` leaves it. The radio is a system service, starts with the Pi and does not depend on this screen.

`server-cli.sh tune 100.6 wfm` gives one command. In the dashboard, the screen **Opdracht** takes the same commands.

| Command | |
| --- | --- |
| `tune 100.6 wfm`, or `100.6` | tune. Up to 3000 is MHz, above that kHz; or write `7135k` |
| `mode usb`, `width 2400`, `up 5`, `down` | mode, filter width in Hz, steps |
| `squelch 10`, `squelch off`, `gain 30`, `gain auto` | squelch and gain in dB |
| `ppm 1`, `rate 1.024`, `direct on`, `bias on` | settings of the dongle |
| `scan`, `next`, `stop` | scan the band. The dashboard that was used last does this, so one must be open |
| `status`, `clients`, `log`, `restart` | how it is doing |
| `password` | a new password. Only over SSH; every device must log in again |

These are radio commands only. Linux commands stay in SSH, so that a leaked password does not give control over the Pi.

## Good to know

- Frequency, mode, filter, squelch and the settings of the dongle are the same on all devices, and the last change wins. Volume and picture belong to each device.
- One listener needs about 33 Mbit/s, or 16 Mbit/s with `rate 1.024`. The Pi sends the raw signal and each browser does the filtering and sound. A device that is too slow misses blocks, instead of getting a growing delay.
- At most 4 devices can listen at the same time, 2 on a Pi 3 or older. The next one gets a message that the Pi is full. Change it with the option `--users N`, 1 to 20; an update keeps the number.
- Use it in your own network. Do not open the port to the internet; use a VPN for that.
- An RTL-SDR Blog V4 needs `rtl-sdr` 0.6.0-5 or newer. The installer warns when yours is older.
- Service messages: `journalctl -u sdr-advanced`. Stop it with `sudo systemctl stop sdr-advanced`.

## Options and removing

Put a word before the options: `bash -c "$(curl ...)" sdr --port 9443 --users 6`. Updates keep both. `--uninstall` removes the program, and `--uninstall --purge` also the settings and the password. A copy of the installer is in `/opt/sdr-advanced/install.sh`.

| What | Where |
| --- | --- |
| Program | `/opt/sdr-advanced`, `/usr/local/bin/server-cli.sh` |
| Settings, password (as a hash), certificate | `/var/lib/sdr-advanced` |
| Service | `/etc/systemd/system/sdr-advanced.service`, account `sdr-advanced` |
| USB permission, television driver off | `/etc/udev/rules.d/71-sdr-advanced-server.rules`, `/etc/modprobe.d/sdr-advanced-server.conf` |

## Tests

`npm run test:pi` tests the service and the dashboard with a simulated `rtl_tcp`. `pi/test/install.test.sh` installs for real and removes it again; GitHub Actions runs it in Debian.
