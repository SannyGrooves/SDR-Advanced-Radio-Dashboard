#!/usr/bin/env bash
# sdr-advanced.sh - the command sdr-advanced on macOS and Linux, installed by install.sh. Windows has sdr-advanced.ps1.
# It runs app/tools/sdr-server.* in the background, for this computer only, and opens a browser that has WebUSB.
# Written for bash 3.2, the version on every Mac.
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
APP="$HERE/app"
LOG="$HERE/server.log"
STATE="$HERE/server"              # "pid port" of the server
REPO="${SDR_ADVANCED_REPO:-https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard}"
BRANCH="${SDR_ADVANCED_BRANCH:-main}"
FIRST_PORT=8865                   # sdr-console uses 8765 and up. The browser keeps settings per port, so stay on one
MAC=0; [ "$(uname -s)" != Darwin ] || MAC=1
PORT=""; NO_BROWSER=0

usage() {
  cat <<'END'
sdr-advanced [command] [options]

  start        start SDR Advanced and open it in the browser (also without a command)
  stop         stop the server
  status       show whether it runs, and on which address
  update       download and install the latest version
  uninstall    remove SDR Advanced
  help         show this text

Options for start: --port N   --no-browser
END
}
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- server
running() {   # sets PID and URL. The pid may belong to another program by now, so look at its command too (a Mac has no /proc)
  local port
  { read -r PID port < "$STATE"; } 2>/dev/null || return 1
  URL="http://localhost:$port/"
  case "$(tr '\0' ' ' 2>/dev/null < "/proc/$PID/cmdline" || ps -ww -p "$PID" -o command= 2>/dev/null)" in *"$APP/tools/sdr-server."*) return 0 ;; *) return 1 ;; esac
}
answers() { curl -sf -o /dev/null --noproxy '*' --max-time 2 "http://127.0.0.1:$1/index.html"; }
port_free() {   # curl: 7 = nothing listens there
  curl -s -o /dev/null --noproxy '*' --max-time 2 "http://127.0.0.1:$1/"
  [ $? = 7 ]
}

start() {
  local port="$PORT" i=0 server
  if running; then
    echo "Already running: $URL"
    [ -z "$PORT" ] || [ "$URL" = "http://localhost:$PORT/" ] || echo "To change the port, run: sdr-advanced stop"
    open_browser; return
  fi
  if [ -z "$port" ]; then
    for port in $(seq $FIRST_PORT $((FIRST_PORT + 9))) none; do [ "$port" != none ] && port_free "$port" && break; done
    [ "$port" != none ] || die "ports $FIRST_PORT to $((FIRST_PORT + 9)) are all in use; choose another with --port"
  elif ! port_free "$port"; then die "port $port is in use"; fi

  # On a Mac python3 can be a stub that asks to install developer tools, but perl is always there
  if [ $MAC = 0 ] && python3 -c 'import sys; sys.exit(sys.version_info < (3, 7))' 2>/dev/null; then
    server=(python3 "$APP/tools/sdr-server.py" --root "$APP" --port "$port" --quiet)
  else
    command -v perl >/dev/null || die "python3 (3.7 or newer) or perl is needed"
    server=(perl "$APP/tools/sdr-server.pl" "$APP" "$port")
  fi
  # a session of its own: closing the terminal does not stop the server. The pid stays the same
  if [ $MAC = 1 ]; then server=(perl -MPOSIX=setsid -e 'setsid(); exec @ARGV or die $!' "${server[@]}"); else server=(setsid "${server[@]}"); fi
  "${server[@]}" > "$LOG" 2>&1 < /dev/null &
  PID=$!
  echo "$PID $port" > "$STATE" || { kill "$PID"; die "cannot write $STATE"; }
  until answers "$port" && running; do
    i=$((i + 1))
    if [ $i -gt 50 ] || ! kill -0 "$PID" 2>/dev/null; then
      kill "$PID" 2>/dev/null; rm -f "$STATE"
      tail -n 5 "$LOG" >&2
      die "the server did not start"
    fi
    sleep 0.2
  done
  echo "SDR Advanced is running: $URL"
  open_browser
  echo "Stop it with: sdr-advanced stop"
}

stop() {
  local i=0
  if ! running; then rm -f "$STATE"; echo "Not running."; return; fi
  kill "$PID"
  while running; do
    i=$((i + 1)); [ $i -le 25 ] || die "the server does not stop (process $PID)"
    sleep 0.2
  done
  rm -f "$STATE"
  echo "Stopped."
}

# ---------------------------------------------------------------- browser
mac_open() {   # "open" can hang while the browser starts, and then the SDR Advanced app would never end: wait 5 seconds at most
  local pid
  open -a "$1" "$URL" >/dev/null 2>&1 &
  pid=$!
  for _ in $(seq 25); do kill -0 $pid 2>/dev/null || break; sleep 0.2; done
  if kill -0 $pid 2>/dev/null; then return 0; fi
  wait $pid
}
open_browser() {
  local b
  [ $NO_BROWSER = 0 ] || return 0
  if [ $MAC = 1 ]; then
    for b in "Google Chrome" "Microsoft Edge" "Brave Browser" Chromium; do
      if mac_open "$b"; then echo "Opened in $b."; return; fi
    done
  else
    for b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge microsoft-edge-stable brave-browser brave; do
      command -v "$b" >/dev/null || continue
      setsid "$b" "$URL" >/dev/null 2>&1 < /dev/null &
      echo "Opened in $b."; return
    done
  fi
  echo "Chrome, Edge, Brave or Chromium not found. Other browsers cannot use the dongle: simulator only."
  if [ $MAC = 1 ]; then open "$URL"; else xdg-open "$URL" >/dev/null 2>&1; fi || echo "Open $URL yourself."
}

# ---------------------------------------------------------------- main
update() {
  local script
  script="$(curl -fsSL "${REPO/github.com/raw.githubusercontent.com}/$BRANCH/installers/install.sh")" && [ -n "$script" ] ||
    die "download failed, nothing changed"
  exec bash -c "$script" sdr-advanced --no-start "$@"
}

main() {
  local cmd=start
  case "${1:-}" in ''|--port*|--no-browser) ;; *) cmd="$1"; shift ;; esac
  case "$cmd" in
    update) update "$@" ;;
    uninstall) exec bash "$HERE/install.sh" --uninstall "$@" ;;
  esac
  while [ $# -gt 0 ]; do
    case "$1" in
      --no-browser) NO_BROWSER=1 ;;
      --port) [ $# -ge 2 ] || die "--port needs a number"; PORT="$2"; shift ;;
      --port=*) PORT="${1#--port=}" ;;
      *) die "unknown option: $1 (see: sdr-advanced help)" ;;
    esac
    shift
  done
  case "$PORT" in *[!0-9]*) die "invalid port: $PORT" ;; esac
  case "$cmd" in
    start) start ;;
    stop) stop ;;
    status) if running; then echo "Running: $URL"; else echo "Not running."; exit 3; fi ;;
    help|-h|--help) usage ;;
    *) die "unknown command: $cmd (see: sdr-advanced help)" ;;
  esac
}
main "$@"; exit      # on one line: an update may replace this file while it runs
