#!/usr/bin/env bash
# pyrefox.sh: fork dev loop. Run with: npm run -s vf -- <cmd>
#
#   fetch             download + unpack the Firefox source named in pyrefox.json into engine/
#   patch             copy src/browser + staged pages into engine/, apply patches/ (idempotent)
#   configure [dev|release]  mach configure only (fast check of the toolchain and mozconfig)
#   build [dev|release]  full mach build (Lane 3; first bake)
#   faster            mach build faster (Lane 2: jar.mn, .sys.mjs, prefs)
#   sync              build pages + chrome into dist/chrome, link it as <objdir>/dist/bin/pyrefox-dev (Lane 1)
#   run [args]        launch the dev objdir build with PYREFOX_DEV_LOADER=1
#   status            show versions, engine and objdir state
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
ENGINE="$ROOT/engine"
VERSION="$(node -p 'require("./pyrefox.json").version.base')"
OBJ_DEV="$ENGINE/obj-pyrefox/dist/bin"
log() { printf '[vf] %s\n' "$*" >&2; }

need_engine() {
	[[ -f "$ENGINE/mach" ]] || {
		log "no engine/; run: npm run -s vf -- fetch"
		exit 1
	}
}

do_fetch() {
	if [[ -f "$ENGINE/mach" ]]; then
		log "engine/ already holds $(cat "$ENGINE/browser/config/version.txt")"
		return
	fi
	local tar="$ROOT/.cache/firefox-$VERSION.source.tar.xz"
	mkdir -p "$ROOT/.cache"
	if [[ ! -s "$tar" ]]; then
		log "downloading firefox-$VERSION source"
		local url="https://archive.mozilla.org/pub/firefox/releases/$VERSION/source/firefox-$VERSION.source.tar.xz"
		if command -v ax >/dev/null 2>&1; then
			ax "$url" -f -m 7200 --max-bytes 4000000000 -o "$tar.part" >/dev/null
		else
			# ax is not in nixpkgs; take curl from a throwaway nix-shell.
			nix-shell -p curl --run "curl -fL --retry 3 -o '$tar.part' '$url'"
		fi
		mv "$tar.part" "$tar"
	fi
	log "unpacking into engine/"
	mkdir -p "$ENGINE.part"
	tar -xJf "$tar" -C "$ENGINE.part" --strip-components=1
	mv "$ENGINE.part" "$ENGINE"
	log "engine/ = $(cat "$ENGINE/browser/config/version.txt")"
}

do_patch() {
	need_engine
	cp -r "$ROOT/src/browser/." "$ENGINE/browser/"
	if [[ -d "$ROOT/src/toolkit" ]]; then
		cp -r "$ROOT/src/toolkit/." "$ENGINE/toolkit/"
	fi
	local dest="$ENGINE/browser/components/pyrefox/content"
	rm -rf "$dest"
	mkdir -p "$dest"
	if [[ -d "$ROOT/dist/chrome/content" ]]; then
		cp -r "$ROOT/dist/chrome/content/." "$dest/"
	else
		log "dist/chrome/content missing; run: npm run -s vf -- sync (or npm run -s build) first"
		exit 1
	fi
	cp "$ROOT"/dist/modules/*.sys.mjs "$ENGINE/browser/components/pyrefox/"
	local p
	for p in "$ROOT"/patches/*.patch; do
		if patch -d "$ENGINE" -p1 -R -s -f --dry-run <"$p" >/dev/null 2>&1; then
			log "already applied: $(basename "$p")"
		else
			patch -d "$ENGINE" -p1 -F0 -s <"$p"
			log "applied: $(basename "$p")"
		fi
	done
}

# Resource caps so a build never starves the desktop (desktop Firefox alone
# uses ~17 GB of the 31 GB). Override per run, e.g. VF_JOBS=12 VF_MEM_MAX=14G.
# MemoryHigh throttles the build first; MemoryMax OOM-kills only the build's
# own cgroup, never other processes.
VF_JOBS="${VF_JOBS:-8}"
VF_MEM_HIGH="${VF_MEM_HIGH:-8G}"
VF_MEM_MAX="${VF_MEM_MAX:-10G}"
VF_CPU_QUOTA="${VF_CPU_QUOTA:-1600%}"
export CARGO_BUILD_JOBS="$VF_JOBS"

# Run a command inside a capped systemd user scope when one is available.
limited() {
	if command -v systemd-run >/dev/null 2>&1 && systemctl --user show-environment >/dev/null 2>&1; then
		systemd-run --user --scope --quiet --collect \
			-p MemoryHigh="$VF_MEM_HIGH" -p MemoryMax="$VF_MEM_MAX" \
			-p CPUQuota="$VF_CPU_QUOTA" -p CPUWeight=20 -p IOWeight=20 \
			-- "$@"
	else
		log "systemd-run unavailable; running with nice/ionice only"
		nice -n 19 ionice -c 3 "$@"
	fi
}

do_build() {
	need_engine
	local kind="${1:-dev}"
	cp "$ROOT/configs/mozconfig.$kind" "$ENGINE/mozconfig"
	(cd "$ENGINE" && limited ./mach build -j "$VF_JOBS" --priority idle)
}

do_sync() {
	npm run -s build
	date +%s%N >"$ROOT/dist/chrome/.stamp"
	if [[ -d "$OBJ_DEV" ]]; then
		rm -rf "$OBJ_DEV/pyrefox-dev"
		ln -s "$ROOT/dist/chrome" "$OBJ_DEV/pyrefox-dev"
		log "linked $OBJ_DEV/pyrefox-dev -> dist/chrome"
	else
		log "built dist/chrome; no dev objdir yet, so nothing to link (npm run -s vf -- build)"
	fi
}

cmd="${1:-}"
shift || true
case "$cmd" in
fetch) do_fetch ;;
patch) do_patch ;;
build) do_build "${1:-dev}" ;;
configure)
	need_engine
	cp "$ROOT/configs/mozconfig.${1:-dev}" "$ENGINE/mozconfig"
	(cd "$ENGINE" && limited ./mach configure)
	;;
faster)
	need_engine
	(cd "$ENGINE" && ./mach build faster)
	;;
sync) do_sync ;;
run)
	[[ -x "$OBJ_DEV/pyrefox" ]] || {
		log "no dev build at $OBJ_DEV/pyrefox"
		exit 1
	}
	PYREFOX_DEV_LOADER=1 exec "$OBJ_DEV/pyrefox" "$@"
	;;
status)
	log "pyrefox.json base: $VERSION"
	if [[ -f "$ENGINE/mach" ]]; then log "engine: $(cat "$ENGINE/browser/config/version.txt")"; else log "engine: missing"; fi
	if [[ -d "$OBJ_DEV" ]]; then log "dev objdir: present"; else log "dev objdir: missing"; fi
	;;
*)
	sed -n '2,11p' "$0"
	exit 1
	;;
esac
