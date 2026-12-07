#!/usr/bin/env bash
# Capture documentation screenshots without touching the user's session:
# a private Xvfb display, a throwaway profile (no real logins/history shown)
# and marionette on its own port. Everything it starts is stopped on exit.
#
# Usage: bash .opencode/tools/doc-screenshots.sh [output-dir]
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
BIN=$ROOT/engine/obj-pyrefox/dist/bin/pyrefox
OUT=${1:-$ROOT/.documentation/screenshots}
DISP=:77
PORT=2829
WORK=/tmp/opencode/doc-shots
PROF=$WORK/profile
PDF=$WORK/sample.pdf
LOG=$ROOT/.cache/logs/doc-shots.log
FPID=""
XPID=""

cleanup() {
	if [ -n "$FPID" ]; then
		kill -TERM "$FPID" 2>/dev/null
		for _ in $(seq 1 20); do
			kill -0 "$FPID" 2>/dev/null || break
			sleep 1
		done
		kill -KILL "$FPID" 2>/dev/null
	fi
	[ -n "$XPID" ] && kill "$XPID" 2>/dev/null
	wait 2>/dev/null
	echo "cleanup: shots-pyrefox=$(kill -0 "$FPID" 2>/dev/null && echo alive || echo stopped) xvfb=$(kill -0 "$XPID" 2>/dev/null && echo alive || echo stopped) port$PORT-listeners=$(ss -ltn | grep -c ":$PORT ")"
}
trap cleanup EXIT

mkdir -p "$OUT" "$WORK" "$(dirname "$LOG")"
rm -rf "$PROF"
mkdir -p "$PROF"
cat >"$PROF/user.js" <<EOF
user_pref("marionette.port", $PORT);
user_pref("browser.aboutwelcome.enabled", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("startup.homepage_welcome_url", "");
user_pref("startup.homepage_welcome_url.additional", "");
user_pref("datareporting.policy.firstRunURL", "");
user_pref("browser.startup.page", 0);
EOF

magick -size 1240x1754 xc:white -fill black -pointsize 64 -annotate +120+220 'Pyrefox PDF tools' -pointsize 32 -annotate +120+320 'Sample page for the documentation screenshot.' "$PDF" 2>/dev/null || echo "warn: sample PDF not created"

Xvfb "$DISP" -screen 0 1600x1000x24 -nolisten tcp >/dev/null 2>&1 &
XPID=$!
sleep 1

DISPLAY=$DISP MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 "$BIN" --no-remote --marionette -profile "$PROF" >"$LOG" 2>&1 </dev/null &
FPID=$!
for _ in $(seq 1 60); do
	ss -ltn | grep -q ":$PORT " && break
	sleep 1
done
ss -ltn | grep -q ":$PORT " || {
	echo "marionette never listened on $PORT"
	exit 1
}

MCLIENT=$ROOT/engine/testing/marionette/client python3 - "$OUT" "$DISP" "$PDF" "$PORT" <<'PY'
import os, sys, time, subprocess
sys.path[:0] = [os.environ['MCLIENT'], '/tmp/opencode/stubs']
from marionette_driver.marionette import Marionette

out, disp, pdf, port = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
m = Marionette(host='127.0.0.1', port=port)
m.start_session()
m.set_context('chrome')
try:
    m.set_window_rect(x=0, y=0, width=1600, height=1000)
except Exception as e:
    print('rect:', str(e).splitlines()[0])


def js(src, *args):
    try:
        return m.execute_script(src, script_args=list(args), new_sandbox=False)
    except Exception as e:
        print('js error:', str(e).splitlines()[0][:200])
        return None


def shot(name, wait=1.5):
    time.sleep(wait)
    path = os.path.join(out, name + '.png')
    subprocess.run(['import', '-display', disp, '-window', 'root', path], check=False)
    print('shot', name)


def tab(url, wait=3):
    js('gBrowser.selectedTab = gBrowser.addTrustedTab(arguments[0]);', url)
    time.sleep(wait)


def close_popups():
    js('for (const p of document.querySelectorAll("panel, menupopup")) { if (p.state == "open") p.hidePopup(); }')
    time.sleep(0.5)


time.sleep(4)

tab('chrome://pyrefox/content/home/home.html')
shot('01-home')

tab('chrome://pyrefox/content/library/library.html')
shot('02-library')

tab('chrome://pyrefox/content/logins/logins.html')
shot('03-logins')

tab('about:preferences')
shot('04-settings')

js('PanelUI.show();')
shot('05-app-menu')
js('PanelUI.hide();')
time.sleep(0.5)

print('urlbar:', js('gURLBar.search("pyrefox"); return "ok";'))
shot('06-urlbar-dropdown', 2.5)
js('gURLBar.view.close(); gURLBar.blur();')
time.sleep(0.5)

print('cheatsheet:', js('''
let p = document.getElementById("pyrefox-shortcut-cheatsheet-panel");
if (!p) {
  const k = [...document.querySelectorAll("key")].find(e => /cheatsheet/i.test(e.id));
  if (!k) return "no panel, no key";
  k.dispatchEvent(new Event("command", { bubbles: true }));
  return "opened via key " + k.id;
}
p.openPopupAtScreen(window.screenX + 500, window.screenY + 90, false);
return p.id;
'''))
shot('07-shortcut-cheatsheet', 2)
close_popups()

tab('about:config', 3)
js('const d = gBrowser.selectedBrowser.contentDocument; d?.getElementById("show-all")?.click();')
time.sleep(2)
print('about:config ticks:', js('''
const d = gBrowser.selectedBrowser.contentDocument;
const boxes = [...d.querySelectorAll("input[type=checkbox]")].slice(2, 6);
for (const b of boxes) b.click();
return boxes.length;
'''))
shot('08-about-config-multiselect')

print('split:', js('''
const a = gBrowser.addTrustedTab("about:license");
const b = gBrowser.addTrustedTab("about:mozilla");
gBrowser.selectedTab = a;
if (typeof gBrowser.addTabSplitView == "function") { gBrowser.addTabSplitView([a, b]); return "split"; }
return "no addTabSplitView";
'''))
shot('09-split-view', 3)

if os.path.exists(pdf):
    tab('file://' + pdf, 5)
    shot('10-pdf-viewer')

js('gCustomizeMode.enter();')
shot('11-customize-mode', 4)
js('gCustomizeMode.exit();')
time.sleep(2)

tab('about:mozilla', 3)
print('quicktabs:', js('if (!window.QuickTabs) return "missing"; window.QuickTabs.openFromCurrent(); return "ok";'))
shot('12-quick-tabs', 3)

m.delete_session()
PY
ls -1 "$OUT"
