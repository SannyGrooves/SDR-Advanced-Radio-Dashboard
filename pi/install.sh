#!/usr/bin/env bash
# install.sh - installs SDR Advanced on a Raspberry Pi or another computer with Debian Linux, without a screen.
# The dongle is plugged into this computer; every browser in the network can use it, after a login.
#
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/pi/install.sh)"
# or, from a downloaded copy of the repo: bash pi/install.sh
#
# Run it as your normal user. Run it again to update. Options, after a word such as 'sdr' with the curl line:
#   --port N      another port than 8443
#   --users N     how many devices can listen at the same time, 1 to 20; normally 4, or 2 on a Pi 3 or older. An update keeps it
#   --uninstall   remove it; --uninstall --purge also removes the settings, the password and the certificate
# Environment: SDR_ADVANCED_REPO and SDR_ADVANCED_BRANCH install from another copy or branch.
set -u

REPO="${SDR_ADVANCED_REPO:-https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard}"
BRANCH="${SDR_ADVANCED_BRANCH:-main}"
BASE=/opt/sdr-advanced
DATA=/var/lib/sdr-advanced
UNIT=/etc/systemd/system/sdr-advanced.service
LINK=/usr/local/bin/server-cli.sh
RULES=/etc/udev/rules.d/71-sdr-advanced-server.rules
BLACKLIST=/etc/modprobe.d/sdr-advanced-server.conf
ACCOUNT=sdr-advanced
PORT=""; USERS=""; UNINSTALL=0; PURGE=0; TMP=""

step() { printf '\n==> %s\n' "$*"; }
warn() { printf 'Warning: %s\n' "$*" >&2; }
die()  { printf 'Error: %s\n' "$*" >&2; exit 1; }
put()  { sudo install -D -m "${2:-644}" /dev/stdin "$1"; }      # writes what comes in to a file of the system
reload_udev() { { sudo udevadm control --reload-rules && sudo udevadm trigger --subsystem-match=usb --action=change; } 2>/dev/null || true; }

uninstall() {
  [ -e "$UNIT" ] || [ -d "$BASE" ] || [ $PURGE = 1 ] || die "SDR Advanced is not installed as a service"
  step "Removing SDR Advanced"
  sudo systemctl disable --now sdr-advanced 2>/dev/null
  sudo rm -rf "$BASE" "$UNIT" "$RULES" "$BLACKLIST"
  if [ "$(readlink "$LINK")" = "$BASE/server-cli.sh" ]; then sudo rm -f "$LINK"; fi
  sudo systemctl daemon-reload; reload_udev
  if [ $PURGE = 1 ]; then
    sudo rm -rf "$DATA"
    if id "$ACCOUNT" >/dev/null 2>&1; then sudo userdel "$ACCOUNT"; fi
    echo "Removed, with the settings and the password."
  else echo "Removed. The settings and the password are still in $DATA; remove those with --uninstall --purge."; fi
}

main() {
  local here="" src="" f version answer group old_port=8443 old_users="" n
  while [ $# -gt 0 ]; do
    case "$1" in
      --port) PORT="${2:-}"; [[ "$PORT" =~ ^[0-9]{4,5}$ ]] && [ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ] || die "--port needs a number from 1024 to 65535"; shift ;;
      --users) USERS="${2:-}"; [[ "$USERS" =~ ^[0-9]{1,2}$ ]] && [ "$((10#$USERS))" -ge 1 ] && [ "$((10#$USERS))" -le 20 ] || die "--users needs a number from 1 to 20"; USERS=$((10#$USERS)); shift ;;
      --uninstall) UNINSTALL=1 ;;
      --purge) PURGE=1 ;;
      *) die "unknown option: $1" ;;
    esac
    shift
  done
  [ $PURGE = 0 ] || [ $UNINSTALL = 1 ] || die "--purge only works together with --uninstall"
  [ "$(id -u)" != 0 ] || die "run this as your normal user, without sudo. It asks for your password when needed."
  command -v sudo >/dev/null || die "sudo is not installed"
  command -v apt-get >/dev/null || die "this installer is for Raspberry Pi OS, Debian and Ubuntu"
  [ -d /run/systemd/system ] || die "systemd does not run here"
  if [ $UNINSTALL = 1 ]; then uninstall; return; fi
  TMP="$(mktemp -d)" || die "cannot create a temporary folder"
  trap 'rm -rf "$TMP"' EXIT

  step "Packages"
  sudo apt-get update -q || warn "apt-get update reported a problem; trying to install anyway"
  sudo env DEBIAN_FRONTEND=noninteractive apt-get install -yq --no-install-recommends rtl-sdr tmux openssl python3 curl ca-certificates || die "installing packages failed, nothing else was changed"
  python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' || die "Python 3.9 or newer is needed. Update the system first"
  version="$(dpkg-query -W -f '${Version}' rtl-sdr)"
  if dpkg --compare-versions "$version" lt 0.6.0-5; then warn "rtl-sdr $version is too old for an RTL-SDR Blog V4. Other dongles work."; fi

  # this file inside a copy of the repo: use that copy; otherwise download
  [ -z "${BASH_SOURCE[0]:-}" ] || here="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd -P)"
  if [ -n "$here" ] && [ -f "$here/../app/index.html" ] && [ -f "$here/sdr-pi.py" ]; then src="$here/.."
  else
    step "Downloading $REPO ($BRANCH)"
    src="$TMP/repo"; mkdir "$src"
    curl -fL --progress-bar -o "$TMP/repo.tar.gz" "$REPO/archive/refs/heads/$BRANCH.tar.gz" && tar -xzf "$TMP/repo.tar.gz" -C "$src" --strip-components 1 || die "download failed"
  fi
  for f in app/index.html app/js/source-pi.js pi/sdr-pi.py pi/login.html pi/server-cli.sh pi/install.sh; do [ -f "$src/$f" ] || die "$f is missing in the download"; done

  step "RTL-SDR dongle"
  # the service runs without anybody at the screen, so the rule gives the dongle to a group and not to the user who is logged in
  put "$RULES" <<'END' && put "$BLACKLIST" <<'END2' || die "cannot write the USB rules"
# RTL-SDR dongles for the service of SDR Advanced
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="0bda", ATTR{idProduct}=="2832", GROUP="plugdev", MODE="0660"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="0bda", ATTR{idProduct}=="2838", GROUP="plugdev", MODE="0660"
END
# the television driver keeps other programs from opening an RTL-SDR dongle (SDR Advanced)
blacklist dvb_usb_rtl28xxu
END2
  getent group plugdev >/dev/null || sudo groupadd --system plugdev
  if [ -d /sys/module/dvb_usb_rtl28xxu ]; then sudo modprobe -r dvb_usb_rtl28xxu || warn "the television driver is in use; restart the computer once."; fi
  reload_udev

  step "Installing to $BASE"
  id "$ACCOUNT" >/dev/null 2>&1 || sudo useradd --system --user-group --home-dir "$DATA" --no-create-home --shell /usr/sbin/nologin "$ACCOUNT" || die "cannot create the account $ACCOUNT"
  sudo rm -rf "$BASE.new"
  sudo mkdir -p "$BASE.new" && sudo cp -R "$src/app" "$BASE.new/app" && sudo rm -rf "$BASE.new/app/test" "$BASE.new/app/.run" &&
    sudo cp "$src/pi/sdr-pi.py" "$src/pi/login.html" "$src/pi/server-cli.sh" "$src/pi/install.sh" "$BASE.new/" &&
    sudo chown -R root:root "$BASE.new" && sudo chmod -R u=rwX,go=rX "$BASE.new" && sudo chmod 755 "$BASE.new/server-cli.sh" || die "copy failed"
  if [ -f "$UNIT" ]; then old_port="$(sed -n 's/^ExecStart=.*--port \([0-9]*\).*/\1/p' "$UNIT")"; old_users="$(sed -n 's/^ExecStart=.*--max-clients[ =]\([0-9]*\).*/\1/p' "$UNIT")"; fi      # an update keeps both
  PORT="${PORT:-${old_port:-8443}}"; USERS="${USERS:-$old_users}"
  sudo systemctl stop sdr-advanced 2>/dev/null
  sudo rm -rf "$BASE" && sudo mv "$BASE.new" "$BASE" || die "could not replace the old version"
  if [ -e "$LINK" ] && [ "$(readlink "$LINK")" != "$BASE/server-cli.sh" ]; then warn "$LINK exists already and is not from this installer. Use $BASE/server-cli.sh"
  else sudo ln -sfn "$BASE/server-cli.sh" "$LINK"; fi
  group="$(id -gn)"      # this user may give commands over SSH
  put "$UNIT" <<END || die "cannot write $UNIT"
# written by pi/install.sh of SDR Advanced
[Unit]
Description=SDR Advanced, the radio for every browser in the network
Wants=network-online.target
After=network-online.target
StartLimitIntervalSec=0

[Service]
ExecStart=/usr/bin/python3 $BASE/sdr-pi.py --app $BASE/app --data $DATA --port $PORT${USERS:+ --max-clients $USERS}
User=$ACCOUNT
Group=$group
SupplementaryGroups=plugdev
StateDirectory=sdr-advanced
StateDirectoryMode=0700
RuntimeDirectory=sdr-advanced
RuntimeDirectoryMode=0750
Restart=always
RestartSec=2
# reception goes before other work, and the service can only touch its own files and USB
Nice=-5
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
CapabilityBoundingSet=
DevicePolicy=closed
DeviceAllow=char-usb_device rw

[Install]
WantedBy=multi-user.target
END
  sudo systemctl daemon-reload && sudo systemctl enable -q sdr-advanced && sudo systemctl restart sdr-advanced || die "the service does not start. See: journalctl -u sdr-advanced"
  for n in $(seq 40) none; do [ "$n" != none ] && answer="$("$BASE/server-cli.sh" status 2>/dev/null)" && break; sleep 0.5; done
  [ "$n" != none ] || { sudo journalctl -u sdr-advanced -n 20 --no-pager; die "the service does not answer"; }

  step "Finished"
  printf '%s\n\n' "$answer"
  if ! sudo test -e "$DATA/login.json"; then "$BASE/server-cli.sh" password || die "no password was made. Try: server-cli.sh password"; echo; fi
  echo "Open the dashboard address above on any device in your network. The browser warns once that it"
  echo "does not know the certificate: this computer made it itself. Choose to go on."
  echo "Over SSH, type: server-cli.sh"
}
main "$@"; exit
