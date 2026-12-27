#!/usr/bin/env bash
# server-cli.sh - the command line of SDR Advanced on a Raspberry Pi, for over SSH. Installed by pi/install.sh.
#   server-cli.sh                     opens the command line. It stays open when the SSH connection ends:
#                                     run server-cli.sh again, from any computer, and you are back where you were
#   server-cli.sh tune 100.6 wfm      gives one command
# The radio itself is a system service (sdr-advanced) and never depends on this command line.
set -u
HERE="$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")"
CLI=(python3 "$HERE/sdr-pi.py")
[ -z "${SDR_SOCKET:-}" ] || CLI+=(--socket "$SDR_SOCKET")
CLI+=(--cli)

case "${1:-}" in
  -h|--help) sed -n '2,6s/^# \{0,1\}//p' "$0"; exec "${CLI[@]}" help ;;
  --inside)      # in tmux: 'exit' only leaves it, so the screen is still there the next time
    trap '' HUP
    while :; do
      if "${CLI[@]}"; then tmux detach-client -s sdr; else echo "The command line stopped; starting again."; sleep 2; fi
    done ;;
  "") ;;
  *) exec "${CLI[@]}" "$@" ;;
esac
if [ ! -t 0 ]; then exec "${CLI[@]}" status; fi
if [ -n "${TMUX:-}" ] || ! command -v tmux >/dev/null; then exec "${CLI[@]}"; fi
exec tmux new-session -A -s sdr -- "$(readlink -f "$0")" --inside
