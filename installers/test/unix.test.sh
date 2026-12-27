#!/bin/bash
# Test of install.sh and sdr-advanced on macOS and Linux: installs for real and removes it again; meant for CI.
#   bash installers/test/unix.test.sh            this checkout
#   bash installers/test/unix.test.sh online     the way the curl line does it, from SDR_ADVANCED_REPO and SDR_ADVANCED_BRANCH
set -u
cd "$(dirname "$0")/../.." || exit 1
MODE="${1:-local}"
BIN="$HOME/.local/bin/sdr-advanced"
URL=http://127.0.0.1:8865
if [ "$(uname -s)" = Darwin ]; then
  MAC=1; BASE="$HOME/Library/Application Support/SDR-Advanced"; MENU="$HOME/Applications/SDR Advanced.app"
else
  MAC=0; BASE="$HOME/.local/share/sdr-advanced"; MENU="$HOME/.local/share/applications/sdr-advanced.desktop"
fi
fail() { echo "FAIL: $*"; cat "$BASE/server.log" 2>/dev/null; exit 1; }
up()   { curl -sf --max-time 3 "${1:-$URL}/index.html" | grep -q 'main.js'; }
run()  { if [ "$MODE" = online ]; then /bin/bash -c "$(cat installers/install.sh)" sdr "$@"; else /bin/bash installers/install.sh "$@"; fi </dev/null; }
wait_up() { for _ in $(seq 40); do up && return; sleep 0.5; done; return 1; }

[ ! -e "$BASE" ] && [ ! -e "$BIN" ] || { echo "FAIL: already installed; not touching it"; exit 1; }
PROFILE="$HOME/.zprofile"; before="$(cat "$PROFILE" 2>/dev/null)"

echo "== install ($MODE)"
run --yes --no-browser || fail "install"
up || fail "the server does not answer"
curl -sI "$URL/js/audio-worklet.js" | grep -qi '^content-type: text/javascript' || fail "wrong type for JavaScript"
[ ! -e "$BASE/app/test" ] || fail "the tests were installed"

echo "== commands"
"$BIN" status | grep -q ':8865/' || fail "status"
"$BIN" --no-browser | grep -q 'Already running' || fail "second start"
"$BIN" stop || fail "stop"
up && fail "still runs after stop"
"$BIN" status; [ $? = 3 ] || fail "status after stop"
"$BIN" start --no-browser --port 8899 || fail "other port"
up http://127.0.0.1:8899 || fail "no answer on the other port"
"$BIN" stop
perl "$BASE/app/tools/sdr-server.pl" "$BASE/app" 8865 >/dev/null & other=$!      # another program on our port
for _ in $(seq 20); do up && break; sleep 0.2; done
"$BIN" --no-browser | grep -q ':8866/' || fail "did not go around a port in use"
"$BIN" start --no-browser --port 8865 >/dev/null; "$BIN" stop
"$BIN" start --no-browser --port 8865 && fail "took a port in use"
kill $other; wait $other 2>/dev/null
"$BIN" nonsense && fail "unknown command accepted"

echo "== menu entry"
if [ $MAC = 1 ]; then
  open "$MENU" || fail "the app does not open"
  wait_up || fail "the app did not start the server"
  sleep 5; up || fail "the server stopped together with the app"
  zsh -lc 'command -v sdr-advanced' || fail "not on the PATH of a new Terminal window"
elif command -v desktop-file-validate >/dev/null; then
  desktop-file-validate "$MENU" || fail "menu entry"
  gio launch "$MENU" || fail "the menu entry does not run"
  wait_up || fail "the menu entry did not start the server"
fi

echo "== update"
"$BIN" --no-browser >/dev/null
touch "$BASE/app/old-file"
if [ "$MODE" = online ]; then "$BIN" update --yes || fail "update"; "$BIN" --no-browser; else run --yes --no-browser || fail "update"; fi
up || fail "does not run after the update"
[ ! -e "$BASE/app/old-file" ] || fail "old files kept"

echo "== uninstall"
"$BIN" uninstall --yes </dev/null || fail "uninstall"
up && fail "still runs after uninstall"
for f in "$BASE" "$BIN" "$MENU" /etc/udev/rules.d/70-sdr-advanced.rules /etc/modprobe.d/sdr-advanced.conf; do [ ! -e "$f" ] || fail "still there: $f"; done
[ "$(cat "$PROFILE" 2>/dev/null)" = "$before" ] || fail "$PROFILE was not restored"
run --uninstall && fail "uninstall without an install"
echo "ok: all done ($MODE)"
