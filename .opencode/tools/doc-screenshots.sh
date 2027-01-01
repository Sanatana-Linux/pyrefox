#!/usr/bin/env bash
# Capture documentation screenshots without touching the user's session:
# a private headless Wayland compositor, a throwaway profile (no real
# logins/history shown), and marionette on its own port. Everything it starts
# is stopped on exit.
#
# Usage: bash .opencode/tools/doc-screenshots.sh [output-dir]
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
BIN=${PYREFOX_BIN:-$ROOT/engine/obj-pyrefox/dist/bin/pyrefox}
if [ ! -x "$BIN" ]; then
	BIN=$(command -v pyrefox || true)
fi
if [ ! -x "$BIN" ]; then
	echo "Pyrefox executable not found; set PYREFOX_BIN or add pyrefox to PATH"
	exit 1
fi
OUT=${1:-$ROOT/.documentation/screenshots}
PORT=2829
WORK=/tmp/opencode/doc-shots
PROF=$WORK/profile
RUNTIME=$WORK/runtime
SOCKET=pyrefox-doc-shots
PDF=$WORK/sample.pdf
LOG=$ROOT/.cache/logs/doc-shots.log
FPID=""
WPID=""

cleanup() {
	if [ -n "$FPID" ]; then
		kill -TERM "$FPID" 2>/dev/null
		for _ in $(seq 1 20); do
			kill -0 "$FPID" 2>/dev/null || break
			sleep 1
		done
		kill -KILL "$FPID" 2>/dev/null
	fi
	[ -n "$WPID" ] && kill "$WPID" 2>/dev/null
	wait 2>/dev/null
	echo "cleanup: shots-pyrefox=$(kill -0 "$FPID" 2>/dev/null && echo alive || echo stopped) weston=$(kill -0 "$WPID" 2>/dev/null && echo alive || echo stopped) port$PORT-listeners=$(ss -ltn | grep -c ":$PORT ")"
}
trap cleanup EXIT

mkdir -p "$OUT" "$WORK" "$(dirname "$LOG")"
mkdir -p "$RUNTIME"
chmod 700 "$RUNTIME"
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
user_pref("second-sidebar.web-panels", '[{"uuid":"google-panel","url":"https://www.google.com/","title":"Google","loadOnStartup":true,"dynamicFavicon":true}]');
EOF

magick -size 1240x1754 xc:white -fill black -pointsize 64 -annotate +120+220 'Pyrefox PDF tools' -pointsize 32 -annotate +120+320 'Sample page for the documentation screenshot.' "$PDF" 2>/dev/null || echo "warn: sample PDF not created"

XDG_RUNTIME_DIR="$RUNTIME" weston --backend=headless --renderer=pixman \
	--width=1600 --height=1000 --socket="$SOCKET" --no-config \
	--log="$WORK/weston.log" >/dev/null 2>&1 &
WPID=$!
for _ in $(seq 1 50); do
	[ -S "$RUNTIME/$SOCKET" ] && break
	sleep 0.1
done
[ -S "$RUNTIME/$SOCKET" ] || {
	echo "Weston did not create Wayland socket $RUNTIME/$SOCKET"
	exit 1
}

XDG_RUNTIME_DIR="$RUNTIME" WAYLAND_DISPLAY="$SOCKET" MOZ_ENABLE_WAYLAND=1 MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 "$BIN" --no-remote --marionette \
	--width 1600 --height 1000 -profile "$PROF" >"$LOG" 2>&1 </dev/null &
FPID=$!
for _ in $(seq 1 60); do
	ss -ltn | grep -q ":$PORT " && break
	sleep 1
done
ss -ltn | grep -q ":$PORT " || {
	echo "marionette never listened on $PORT"
	exit 1
}

MCLIENT=$ROOT/engine/testing/marionette/client python3 - "$OUT" "$PDF" "$PORT" <<'PY'
import os, sys, time, subprocess
sys.path[:0] = [os.environ['MCLIENT'], '/tmp/opencode/stubs']
from marionette_driver.marionette import Marionette

out, pdf, port = sys.argv[1], sys.argv[2], int(sys.argv[3])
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
    # Marionette marks the window :root[remotecontrol], which makes Firefox
    # paint red diagonal diagnostic stripes on the URL bar. Strip it before
    # every capture so the screenshots show the real chrome.
    js('document.documentElement.removeAttribute("remotecontrol");')
    time.sleep(wait)
    path = os.path.join(out, name + '.png')
    with open(path, 'wb') as f:
        f.write(m.screenshot(format='binary', full=True))
    print('shot', name)


def tab(url, wait=3):
    js('gBrowser.selectedTab = gBrowser.addTrustedTab(arguments[0]);', url)
    time.sleep(wait)


def close_popups():
    js('for (const p of document.querySelectorAll("panel, menupopup")) { if (p.state == "open") p.hidePopup(); }')
    time.sleep(0.5)


time.sleep(4)

# Screenshot-only dress-up. Keep the status bar consistent across shots; open
# the pre-seeded Google panel only for its dedicated second-sidebar capture.
js('document.documentElement.removeAttribute("remotecontrol");')
time.sleep(3)

print('status bar:', js('''
const widgets = ["downloads-button", "alltabs-button", "unified-extensions-button", "fxa-toolbar-menu-button"];
try { CustomizableUI.addWidgetToArea("spring", "addonbar"); } catch (e) {}
for (const id of widgets) { try { CustomizableUI.addWidgetToArea(id, "addonbar"); } catch (e) {} }
const s = document.createElement("style");
s.textContent = `
#addonbar { height: 34px !important; min-height: 34px !important; max-height: 34px !important; padding: 0 6px !important; -moz-box-align: center !important; border-top: 1px solid rgba(255, 255, 255, 0.1) !important; }
#addonbar toolbarbutton { height: 30px !important; min-height: 30px !important; padding: 0 6px !important; -moz-box-align: center !important; }
#addonbar .toolbarbutton-icon { width: 16px !important; height: 16px !important; }
#statuspanel { visibility: visible !important; -moz-box-align: center !important; align-items: center !important; }
#statuspanel-label { font-size: 12px !important; margin: -11px 0 0 6px !important; color: #bab6c0 !important; }
`;
document.documentElement.appendChild(s);
// Show the link-preview text in the bar, as it appears when hovering a link.
const p = document.getElementById("statuspanel");
if (p) {
  p.setAttribute("type", "status");
  p.removeAttribute("hidden");
  p.removeAttribute("inactive");
  p.setAttribute("label", "https://www.google.com/");
  const label = document.getElementById("statuspanel-label");
  if (label) label.textContent = "https://www.google.com/";
}
return "ok";
'''))
time.sleep(2)

tab('about:pyrefoxview')
shot('01-pyrefoxview')

# Dedicated feature shots: the second sidebar with the Google web panel, and a
# close-up of the status bar with the toolbar buttons moved onto it.
print('web panel place:', js('try { CustomizableUI.addWidgetToArea("google-panel", "sb2-main"); return "ok"; } catch (e) { return String(e); }'))
time.sleep(1)
print('web panel click:', js('const n = document.getElementById("google-panel"); if (!n) return "missing"; n.click(); return "clicked";'))
time.sleep(8)
shot('13-second-sidebar', 2)
subprocess.run(
    ['magick', os.path.join(out, '13-second-sidebar.png'), '-gravity', 'South',
     '-crop', '1600x110+0+0', '+repage', os.path.join(out, '14-statusbar.png')],
    check=False,
)
print('shot 14-statusbar')
print('web panel close:', js('const n = document.getElementById("google-panel"); if (!n) return "missing"; n.click(); return "closed";'))
time.sleep(1)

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
