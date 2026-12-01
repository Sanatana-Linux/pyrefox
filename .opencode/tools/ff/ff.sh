#!/usr/bin/env bash
# ff.sh: drive a real Firefox window (Xvfb :99) for Vaporfox port checks.
#
#   npm run -s ff -- profile              build the demo profile (theme + fx-autoconfig + driver)
#   npm run -s ff -- up [url]             start Firefox if it is not running, wait for the driver
#   npm run -s ff -- start|stop|status    pass through to the theme's repro.sh
#   npm run -s ff -- restart [url]        stop, then up
#   npm run -s ff -- drive [-t secs] <js | @file>   run chrome JS in the window, print the result
#   npm run -s ff -- install-page <name>  copy dist/chrome/content/<name> into the profile as <name>-lit
#
# See README.md in this directory for the traps.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
THEME="${THEME:-/etc/nixos/external/firefox}"
REPRO="$THEME/.opencode/skills/firefox-chrome-repro/scripts/repro.sh"
export PROFILE="${PROFILE:-/tmp/opencode/ff-demo}"
export DISP="${DISP:-:99}"
export DISPLAY="$DISP"
CMD_DIR="${CMD_DIR:-/tmp/opencode/demos}"

log() { printf '[ff] %s\n' "$*" >&2; }

# repro.sh status prints "not running" when stopped, which also matches "running".
is_up() { ! "$REPRO" status 2>&1 | tail -1 | grep -q '^not running'; }

# drive SECS JS: hand JS to zz_demo_driver.uc.js and wait up to SECS for cmd.done.
drive() {
	local secs="$1" code="$2" i
	mkdir -p "$CMD_DIR"
	rm -f "$CMD_DIR/cmd.done"
	printf '%s' "$code" >"$CMD_DIR/cmd.tmp"
	mv "$CMD_DIR/cmd.tmp" "$CMD_DIR/cmd.js"
	for ((i = 0; i < secs * 10; i++)); do
		if [[ -s "$CMD_DIR/cmd.done" ]]; then
			cat "$CMD_DIR/cmd.done"
			return 0
		fi
		sleep 0.1
	done
	# Drop an unread command so it cannot run later and block the next one.
	rm -f "$CMD_DIR/cmd.js"
	log "driver timeout after ${secs}s (is Firefox up? npm run -s ff -- status)"
	return 1
}

do_up() {
	if [[ ! -f "$PROFILE/chrome/JS/zz_demo_driver.uc.js" ]]; then
		log "no command driver in $PROFILE; run: npm run -s ff -- profile"
		return 1
	fi
	is_up || "$REPRO" start "${1:-about:blank}" >&2
	local i
	for ((i = 0; i < 6; i++)); do
		if [[ "$(drive 5 "return 'ok';" 2>/dev/null)" == ok ]]; then
			log "driver ready"
			return 0
		fi
	done
	log "Firefox runs but the driver does not answer (modal prompt? see /tmp/opencode/ff.log)"
	return 1
}

cmd="${1:-}"
shift || true
case "$cmd" in
profile) node "$THEME/.opencode/tools/demos/make-demo-profile.mjs" ;;
up) do_up "${1:-}" ;;
start | stop | status) "$REPRO" "$cmd" "$@" ;;
restart)
	"$REPRO" stop >&2
	do_up "${1:-}"
	;;
drive)
	secs=90
	if [[ "${1:-}" == -t ]]; then
		secs="${2:?-t needs seconds}"
		shift 2
	fi
	code="${1:?usage: ff drive [-t secs] <js | @file>}"
	[[ "$code" == @* ]] && code="$(cat "${code#@}")"
	drive "$secs" "$code"
	;;
install-page)
	name="${1:?usage: ff install-page <name>}"
	src="$ROOT/dist/chrome/content/$name"
	[[ -d "$src" ]] || {
		log "missing $src; run: npm run -s build:pages"
		exit 1
	}
	rm -rf "$PROFILE/chrome/resources/$name-lit"
	cp -r "$src" "$PROFILE/chrome/resources/$name-lit"
	log "installed chrome://userchrome/content/$name-lit/$name.html"
	;;
*)
	sed -n '2,10p' "$0"
	exit 1
	;;
esac
