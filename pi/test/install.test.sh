#!/bin/bash
# Test of pi/install.sh: installs for real and removes it again; meant for CI. There is no dongle, so the radio itself
# is not tested here (see run.mjs).   bash pi/test/install.test.sh [online]
set -u
cd "$(dirname "$0")/../.." || exit 1
MODE="${1:-local}"
fail() { echo "FAIL: $*"; sudo journalctl -u sdr-advanced -n 40 --no-pager; exit 1; }
run()  { if [ "$MODE" = online ]; then bash -c "$(cat pi/install.sh)" sdr "$@"; else bash pi/install.sh "$@"; fi </dev/null; }
code() { curl -sk -o /dev/null -w '%{http_code}' --max-time 5 "$@"; }
up()   { for _ in $(seq 40); do server-cli.sh status >/dev/null 2>&1 && return; sleep 0.5; done; return 1; }
[ ! -e /opt/sdr-advanced ] || { echo "FAIL: already installed; not touching it"; exit 1; }

echo "== install ($MODE)"
out="$(run)" || { echo "$out"; fail install; }
echo "$out" | sed 's/^New password: .*/New password: (hidden)/'
password="$(printf '%s\n' "$out" | sed -n 's/^New password: //p')"
[ -n "$password" ] || fail "no password shown"
grep -q 'no RTL-SDR is plugged in' <<<"$out" || fail "does not say that the dongle is missing"
echo "== login"
[ "$(code https://localhost:8443/js/engine.js)" = 401 ] || fail "open without a login"
jar="$(mktemp)"
[ "$(code -c "$jar" --data-urlencode "password=$password" https://localhost:8443/login)" = 303 ] || fail login
curl -sk -b "$jar" https://localhost:8443/ | grep -q 'data-server="pi"' || fail "the dashboard"
ip="$(hostname -I | cut -d' ' -f1)"
[ "$(code "https://$ip:8443/")" = 200 ] || fail "not reachable from the network"
curl -s -o /dev/null -w '%{redirect_url}' "http://$ip:8443/" | grep -q "^https://$ip:8443/" || fail "http does not go to https"
echo "== rights"
[ "$(ps -o user= -C python3 | grep -c '^sdr-adv')" -ge 1 ] || fail "runs as the wrong user"
sudo -u nobody /opt/sdr-advanced/server-cli.sh status && fail "another user can give commands"
[ "$(sudo stat -c %a /var/lib/sdr-advanced)" = 700 ] || fail "others can read the data folder"
udevadm verify /etc/udev/rules.d/71-sdr-advanced-server.rules 2>/dev/null || [ "$(udevadm --version | cut -d. -f1)" -lt 254 ] || fail "udev rules"
systemd-analyze verify /etc/systemd/system/sdr-advanced.service 2>&1 | grep -i 'sdr-advanced.service.*unknown' && fail "service file"
echo "== comes back after a crash"
sudo systemctl kill -s KILL sdr-advanced; sleep 3; up || fail "did not come back"
systemctl is-enabled -q sdr-advanced || fail "does not start with the computer"
[ "$(code -b "$jar" https://localhost:8443/api/state)" = 200 ] || fail "logged out by the crash"
echo "== update keeps the port, the number of users and the password"
run --users 0 >/dev/null 2>&1 && fail "0 users"
run --port 9443 --users 7 >/dev/null || fail "other port and users"
server-cli.sh status | grep -q 'of at most 7$' || fail "--users"
[ "$(code -b "$jar" https://localhost:9443/api/state)" = 200 ] || fail "other port does not answer"
sudo touch /opt/sdr-advanced/app/old-file
out="$(run)" || fail update
grep -q 'New password' <<<"$out" && fail "the update made another password"
[ ! -e /opt/sdr-advanced/app/old-file ] || fail "old files kept"
[ "$(code -b "$jar" https://localhost:9443/api/state)" = 200 ] || fail "the update lost the port or the login"
server-cli.sh status | grep -q 'of at most 7$' || fail "the update lost the number of users"
if [ "$MODE" = online ]; then      # the installed copy of the installer downloads the rest
  echo "== change an option with the installed copy"
  bash /opt/sdr-advanced/install.sh --users 3 </dev/null >/dev/null || fail "the installed copy"
  server-cli.sh status | grep -q 'of at most 3$' || fail "--users with the installed copy"
fi
echo "== uninstall"
run --uninstall || fail uninstall
for f in /opt/sdr-advanced /usr/local/bin/server-cli.sh /etc/systemd/system/sdr-advanced.service /etc/udev/rules.d/71-sdr-advanced-server.rules /etc/modprobe.d/sdr-advanced-server.conf; do [ ! -e "$f" ] || fail "still there: $f"; done
sudo test -e /var/lib/sdr-advanced/login.json || fail "the settings are gone without --purge"
run --uninstall --purge || fail purge
sudo test ! -e /var/lib/sdr-advanced || fail "settings kept"
id sdr-advanced 2>/dev/null && fail "account kept"
echo "ok: all done ($MODE)"
