#!/usr/bin/env bash
# install.sh - installs SDR Advanced on macOS and Linux, and starts it.
#
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install.sh)"
# or, from a downloaded copy of the repo: bash installers/install.sh (on a Mac you can double-click install-mac.command)
#
# Run it as your normal user. Run it again to update. Options, after a word such as 'sdr' with the curl line:
#   --yes         ask no questions               --no-start    do not start it
#   --no-chrome   do not install a browser       --no-browser  start it, but do not open the browser
#   --no-sudo     change nothing outside your home folder (Linux: no USB permission, no packages)
#   --uninstall   remove SDR Advanced
# Environment: SDR_ADVANCED_REPO and SDR_ADVANCED_BRANCH install from another copy or branch.
# Written for bash 3.2, the version on every Mac.
set -u

REPO="${SDR_ADVANCED_REPO:-https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard}"
BRANCH="${SDR_ADVANCED_BRANCH:-main}"
BIN="$HOME/.local/bin/sdr-advanced"
MARK="# sdr-advanced command, written by install.sh"
MAC=0; [ "$(uname -s)" != Darwin ] || MAC=1
if [ $MAC = 1 ]; then
  BASE="$HOME/Library/Application Support/SDR-Advanced"
  MENU="$HOME/Applications/SDR Advanced.app"
else
  BASE="${XDG_DATA_HOME:-$HOME/.local/share}/sdr-advanced"
  MENU="${XDG_DATA_HOME:-$HOME/.local/share}/applications/sdr-advanced.desktop"
fi
RULES=/etc/udev/rules.d/70-sdr-advanced.rules
BLACKLIST=/etc/modprobe.d/sdr-advanced.conf
PATH_START="# >>> sdr-advanced >>>"; PATH_END="# <<< sdr-advanced <<<"
YES=0; START=1; CHROME=1; SUDO=1; UNINSTALL=0; NO_BROWSER=""; TMP=""; MOUNTED=0

step() { printf '\n==> %s\n' "$*"; }
warn() { printf 'Warning: %s\n' "$*" >&2; }
die()  { printf 'Error: %s\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
ask()  {
  [ $YES = 0 ] || return 0
  local a
  { read -r -p "$1 [y/N] " a < /dev/tty; } 2>/dev/tty || return 1
  case "$a" in y|Y|yes|j|J|ja) return 0 ;; *) return 1 ;; esac
}
cleanup() {
  [ $MOUNTED = 0 ] || hdiutil detach -quiet "$TMP/dmg" || hdiutil detach -quiet -force "$TMP/dmg"
  MOUNTED=0
  [ -z "$TMP" ] || rm -rf "$TMP"
}

# ---------------------------------------------------------------- Linux: packages, browser, dongle
install_packages() {   # the names are the same in every distribution
  [ $SUDO = 1 ] || return 1
  if have apt-get; then
    sudo apt-get update -q || warn "apt-get update reported a problem; trying to install anyway"
    sudo env DEBIAN_FRONTEND=noninteractive apt-get install -yq "$@"
  elif have dnf; then sudo dnf install -y "$@"
  elif have zypper; then sudo zypper --non-interactive install "$@"
  elif have pacman; then sudo pacman -S --needed --noconfirm "$@"
  else return 1; fi
}

linux_browser() {
  local b deb="$TMP/google-chrome.deb"
  for b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge microsoft-edge-stable brave-browser brave; do
    if have "$b"; then echo "Found $b."; return; fi
  done
  echo "No Chrome, Chromium, Edge or Brave found. Firefox cannot use the dongle."
  if [ $CHROME = 0 ] || [ $SUDO = 0 ] || ! ask "Install one now?"; then warn "without such a browser you only have the simulator."; return; fi
  if have apt-get && [ "$(dpkg --print-architecture)" = amd64 ]; then
    curl -fL --progress-bar -o "$deb" https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb &&
      chmod 755 "$TMP" && install_packages "$deb"
  elif have apt-get && have snap; then sudo snap install chromium      # Ubuntu on ARM: no Chrome, and its package is only a pointer to the snap
  else install_packages chromium; fi || warn "no browser was installed. Get one from https://www.google.com/chrome/"
}

linux_dongle() {
  if have snap && [ $SUDO = 1 ] && snap list chromium >/dev/null 2>&1; then
    sudo snap connect chromium:raw-usb && echo "Chromium (snap) may use USB devices."
  fi
  local rules='# RTL-SDR dongles (RTL2832U): the user who is logged in at this computer may open them, so the browser can too.
# Installed by SDR Advanced. The number must stay below 73: 73-seat-late.rules handles uaccess.
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="0bda", ATTR{idProduct}=="2832", TAG+="uaccess"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="0bda", ATTR{idProduct}=="2838", TAG+="uaccess"'
  if [ -e /etc/NIXOS ]; then
    echo "NixOS: add these lines to your configuration and rebuild. This installer cannot do that."
    echo '  hardware.rtl-sdr.enable = true;'
    echo "  users.users.$(id -un).extraGroups = [ \"plugdev\" ];"
    return
  fi
  if [ $SUDO = 0 ]; then echo "Skipped (--no-sudo). The browser may not be allowed to open the dongle."; return; fi
  if [ "$(cat "$RULES" 2>/dev/null)" != "$rules" ] || [ ! -e "$BLACKLIST" ]; then
    echo "This lets you use the dongle and switches off the television driver. It needs your password."
    if printf '%s\n' "$rules" | sudo install -D -m 644 /dev/stdin "$RULES" &&
       printf '%s\n' '# the television driver keeps the browser from opening an RTL-SDR dongle (SDR Advanced)' 'blacklist dvb_usb_rtl28xxu' |
         sudo install -D -m 644 /dev/stdin "$BLACKLIST"; then reload_udev; else
      warn "that did not work: only the simulator is sure to work. Run this installer again to retry."; return
    fi
  fi
  if [ -d /sys/module/dvb_usb_rtl28xxu ]; then
    sudo modprobe -r dvb_usb_rtl28xxu || warn "the television driver is in use; restart the computer once."
  fi
  echo "Ready. Is the dongle plugged in already? Unplug it and plug it in again once."
}
reload_udev() {   # a container has no udev
  { sudo udevadm control --reload-rules && sudo udevadm trigger --subsystem-match=usb --action=change; } 2>/dev/null || true
}

# ---------------------------------------------------------------- macOS: browser
mac_browser() {
  local b
  for b in "Google Chrome" "Microsoft Edge" "Brave Browser" Chromium; do
    if open -Ra "$b" 2>/dev/null; then echo "Found $b."; return; fi
  done
  echo "No Chrome, Edge, Brave or Chromium found. Safari and Firefox cannot use the dongle."
  if [ $CHROME = 0 ] || ! ask "Install Google Chrome now?"; then warn "without such a browser you only have the simulator."; return; fi
  mac_chrome || warn "Google Chrome was not installed. Get it from https://www.google.com/chrome/"
}
mac_chrome() {
  local app="$TMP/dmg/Google Chrome.app" dest=/Applications
  curl -fL --progress-bar -o "$TMP/chrome.dmg" https://dl.google.com/chrome/mac/universal/stable/GGRO/googlechrome.dmg || return 1
  hdiutil attach -quiet -nobrowse -readonly -mountpoint "$TMP/dmg" "$TMP/chrome.dmg" || return 1
  MOUNTED=1
  # EQHXZ8M8AV is Google's Apple developer team
  codesign --verify --deep -R='anchor apple generic and certificate leaf[subject.OU] = "EQHXZ8M8AV"' "$app" ||
    { warn "the download is not signed by Google; not installing it."; return 1; }
  [ -w "$dest" ] || { dest="$HOME/Applications"; mkdir -p "$dest"; }
  ditto "$app" "$dest/Google Chrome.app" && echo "Google Chrome installed in $dest."
}

# ---------------------------------------------------------------- menu entry and PATH
mac_menu() {   # a small app that runs the command, for Finder, Spotlight and the Dock
  rm -rf "$MENU"
  mkdir -p "$MENU/Contents/MacOS" &&
  cat > "$MENU/Contents/Info.plist" <<'END' &&
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>SDR Advanced</string>
  <key>CFBundleIdentifier</key><string>io.github.sannygrooves.sdr-advanced</string>
  <key>CFBundleExecutable</key><string>start</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSUIElement</key><true/>
</dict></plist>
END
  cat > "$MENU/Contents/MacOS/start" <<'END' &&
#!/bin/bash
text="$("$HOME/.local/bin/sdr-advanced" start 2>&1)" && exit 0
osascript -e 'on run a' -e 'display alert "SDR Advanced did not start" message (item 1 of a)' -e 'end run' "$text"
END
  chmod 755 "$MENU/Contents/MacOS/start"
}
linux_menu() {
  local exec
  # in Exec a backslash goes before \ " ` $, every backslash is doubled again, and % becomes %%
  exec="$(printf '%s' "$BIN" | sed 's/[\"`$]/\\&/g; s/\\/\\\\/g; s/%/%%/g')"
  mkdir -p "$(dirname "$MENU")" &&
  cat > "$MENU" <<END
[Desktop Entry]
Type=Application
Name=SDR Advanced
Comment=Radio receiver for RTL-SDR dongles
Exec="$exec" start
Icon=audio-card
Terminal=false
Categories=AudioVideo;Audio;HamRadio;
END
}
mac_path() {   # Linux distributions put ~/.local/bin on the PATH themselves
  local rc
  for rc in "$HOME/.zprofile" "$HOME/.bash_profile"; do
    case "$rc" in *bash*) [ -f "$rc" ] || case "${SHELL:-}" in */bash) ;; *) continue ;; esac ;; esac
    grep -qF "$PATH_START" "$rc" 2>/dev/null && continue
    # shellcheck disable=SC2016      # $HOME and $PATH are for the profile
    printf '\n%s\nexport PATH="$HOME/.local/bin:$PATH"\n%s\n' "$PATH_START" "$PATH_END" >> "$rc" || warn "could not change $rc"
  done
}
remove_path() {
  local rc
  for rc in "$HOME/.zprofile" "$HOME/.bash_profile"; do
    grep -qF "$PATH_START" "$rc" 2>/dev/null && grep -qF "$PATH_END" "$rc" || continue
    awk -v s="$PATH_START" -v e="$PATH_END" '$0 == s { skip = 1 } !skip { print } $0 == e { skip = 0 }' "$rc" > "$TMP/profile" &&
      cat "$TMP/profile" > "$rc" || warn "could not change $rc"      # cat keeps a link and its permissions
  done
}

# ---------------------------------------------------------------- install and uninstall
uninstall() {
  [ -d "$BASE" ] || [ -e "$BIN" ] || die "SDR Advanced is not installed"
  step "Removing SDR Advanced"
  if [ -f "$BASE/sdr-advanced.sh" ]; then bash "$BASE/sdr-advanced.sh" stop || die "nothing removed"; fi
  if grep -qF "$MARK" "$BIN" 2>/dev/null; then rm -f "$BIN"; fi
  rm -rf "$MENU" "$BASE"
  if [ $MAC = 1 ]; then remove_path
  elif [ -e "$RULES" ] || [ -e "$BLACKLIST" ]; then
    if [ $SUDO = 1 ] && sudo rm -f "$RULES" "$BLACKLIST"; then reload_udev; else warn "not removed: $RULES and $BLACKLIST"; fi
  fi
  echo "Removed. Your settings, memories and stations are in the browser; they stay until you clear its site data."
}

main() {
  local here="" src="" f
  while [ $# -gt 0 ]; do
    case "$1" in
      --yes|-y) YES=1 ;;
      --no-start) START=0 ;;
      --no-chrome) CHROME=0 ;;
      --no-sudo) SUDO=0 ;;
      --no-browser) NO_BROWSER=--no-browser ;;
      --uninstall) UNINSTALL=1 ;;
      *) die "unknown option: $1" ;;
    esac
    shift
  done
  [ "$(id -u)" != 0 ] || die "run this as your normal user, without sudo. It asks for your password when needed."
  if [ $MAC = 0 ] && [ $SUDO = 1 ] && ! have sudo; then warn "sudo is not installed; going on without system changes."; SUDO=0; fi
  TMP="$(mktemp -d)" || die "cannot create a temporary folder"
  trap cleanup EXIT
  if [ $UNINSTALL = 1 ]; then uninstall; return; fi
  if [ -e "$BIN" ] && ! grep -qF "$MARK" "$BIN"; then die "$BIN already exists and is not from this installer"; fi

  if [ $MAC = 0 ]; then
    have curl || install_packages curl || die "install curl first"
    have python3 || have perl || install_packages python3 || die "install python3 first"
  fi

  # this file inside a copy of the repo: use that copy; otherwise download
  [ -z "${BASH_SOURCE[0]:-}" ] || here="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd -P)"
  if [ -n "$here" ] && [ -f "$here/../app/index.html" ] && [ -f "$here/sdr-advanced.sh" ]; then
    src="$here/.."
  else
    step "Downloading $REPO ($BRANCH)"
    src="$TMP/repo"; mkdir "$src"
    curl -fL --progress-bar -o "$TMP/repo.tar.gz" "$REPO/archive/refs/heads/$BRANCH.tar.gz" &&
      tar -xzf "$TMP/repo.tar.gz" -C "$src" --strip-components 1 || die "download failed, nothing changed"
  fi
  for f in app/index.html app/tools/sdr-server.py app/tools/sdr-server.pl installers/sdr-advanced.sh installers/install.sh; do
    [ -f "$src/$f" ] || die "$f is missing in the download, nothing changed"
  done

  step "Browser"
  if [ $MAC = 1 ]; then mac_browser; else linux_browser; fi
  if [ $MAC = 0 ]; then step "RTL-SDR dongle"; linux_dongle; fi

  step "Installing to $BASE"
  rm -rf "$BASE/app.new"
  mkdir -p "$BASE" "$(dirname "$BIN")" && cp -R "$src/app" "$BASE/app.new" || die "copy failed"
  rm -rf "$BASE/app.new/.run" "$BASE/app.new/test"
  if [ -f "$BASE/sdr-advanced.sh" ]; then bash "$BASE/sdr-advanced.sh" stop || die "could not stop the running version"; fi
  rm -rf "$BASE/app" && mv "$BASE/app.new" "$BASE/app" &&
    cp "$src/installers/sdr-advanced.sh" "$src/installers/install.sh" "$BASE/" || die "could not replace the old version"
  printf '%s\n%s\nexec bash %q "$@"\n' '#!/usr/bin/env bash' "$MARK" "$BASE/sdr-advanced.sh" > "$BIN" && chmod 755 "$BIN" || die "cannot write $BIN"
  if [ $MAC = 1 ]; then mac_menu && mac_path; else linux_menu; fi || die "cannot write $MENU"
  echo "Done."

  if [ $START = 1 ]; then step "Starting"; "$BIN" start $NO_BROWSER || die "it did not start"; fi

  step "Finished"
  echo "Start it from your applications (SDR Advanced), or type: sdr-advanced"
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) if [ $MAC = 1 ]; then echo "Open a new Terminal window for that command, or use: ~/.local/bin/sdr-advanced"
       else echo "Until you have logged out and in, type: ~/.local/bin/sdr-advanced"; fi ;;
  esac
}
main "$@"; exit
