// Port of the theme's JS/allTabsMenuExpansionPack.uc.js (aminomancer, eval-free
// rewrite). Marks pending, pinned and container rows in the all-tabs menu and
// reverses the order when userChrome.tabs.all-tabs-menu.reverse-order is true.
//
// The TabsPanel prototype and the sheet are app-wide and patched once. The
// theme ran @onlyonce and re-decorated only the first window's panel on a pref
// change; here each window observes the pref for its own panel.
import type { Feature } from "../feature";

const REVERSE_PREF = "userChrome.tabs.all-tabs-menu.reverse-order";
const TABS_LIST_MODULE = "moz-src:///browser/components/tabbrowser/TabsList.sys.mjs";
const CSS = `
  .all-tabs-item[pending="true"] > .all-tabs-button { opacity: .55; }
  .all-tabs-item[pinned="true"] > .all-tabs-button {
    font-weight: 600;
    border-inline-start: 2px solid currentColor;
  }
`;

interface PanelTab extends MozTab {
  userContextId?: number;
  linkedBrowser?: (MozBrowser & { browsingContext?: unknown }) | null;
}
interface TabsPanelInstance {
  containerNode?: Element | null;
}
type PanelMethod = (this: TabsPanelInstance, ...args: unknown[]) => unknown;
interface TabsPanelProto {
  _populate: PanelMethod;
  _addTab?: PanelMethod;
  __vaporfoxATMEP?: boolean;
}
interface StyleSheetService {
  AUTHOR_SHEET: number;
  sheetRegistered(uri: MozURI, type: number): boolean;
  loadAndRegisterSheet(uri: MozURI, type: number): void;
}
interface ATMWindow extends Window {
  gTabsPanel?: { allTabsPanel?: TabsPanelInstance | null };
  gBrowserInit?: { delayedStartupFinished?: boolean };
}

function reverseRequested(): boolean {
  try {
    return Services.prefs.getBoolPref(REVERSE_PREF);
  } catch {
    return false;
  }
}

function decorate(panel: TabsPanelInstance | null | undefined): void {
  const container = panel?.containerNode;
  if (!container) return;
  for (const row of container.querySelectorAll(":scope > .all-tabs-item")) {
    const tab = (row as Element & { _tab?: PanelTab })._tab;
    if (!tab) continue;
    row.toggleAttribute("pending", tab.hasAttribute("pending") || !tab.linkedBrowser?.browsingContext);
    row.toggleAttribute("pinned", !!tab.pinned);
    if (tab.userContextId) row.setAttribute("usercontextid", String(tab.userContextId));
  }
  if (reverseRequested()) {
    const children = [...container.children];
    for (let i = children.length - 1; i >= 0; i--) container.appendChild(children[i]);
  }
}

let patched = false;

/** Wrap _populate/_addTab on the shared prototype and register the sheet. */
function patchOnce(): boolean {
  if (patched) return true;
  let proto: TabsPanelProto;
  try {
    const mod = ChromeUtils.importESModule(TABS_LIST_MODULE) as { TabsPanel: { prototype: TabsPanelProto } };
    proto = mod.TabsPanel.prototype;
  } catch (e) {
    console.warn("[ATMEP] TabsPanel unavailable; not patching.", e);
    return false;
  }
  if (!proto.__vaporfoxATMEP) {
    const populate = proto._populate;
    proto._populate = function (...args) {
      const rv = populate.apply(this, args);
      decorate(this);
      return rv;
    };
    const addTab = proto._addTab;
    if (typeof addTab === "function") {
      proto._addTab = function (...args) {
        const rv = addTab.apply(this, args);
        decorate(this);
        return rv;
      };
    }
    Object.defineProperty(proto, "__vaporfoxATMEP", { value: true });
  }
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService<StyleSheetService>(
    Ci.nsIStyleSheetService,
  );
  const uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(CSS));
  if (!sss.sheetRegistered(uri, sss.AUTHOR_SHEET)) sss.loadAndRegisterSheet(uri, sss.AUTHOR_SHEET);
  patched = true;
  return true;
}

export const allTabsMenu: Feature = {
  name: "allTabsMenu",
  init(window) {
    const win = window as ATMWindow;
    const onPref: MozObserver = () => decorate(win.gTabsPanel?.allTabsPanel);
    let observing = false;
    const start = () => {
      if (!win.gTabsPanel || !patchOnce()) return;
      Services.prefs.addObserver(REVERSE_PREF, onPref);
      observing = true;
    };
    let waiting: MozObserver | null = null;
    if (win.gBrowserInit?.delayedStartupFinished) {
      start();
    } else {
      waiting = (subject, topic) => {
        if (subject !== win) return;
        Services.obs.removeObserver(waiting!, topic);
        waiting = null;
        start();
      };
      Services.obs.addObserver(waiting, "browser-delayed-startup-finished");
    }
    win.addEventListener(
      "unload",
      () => {
        if (waiting) Services.obs.removeObserver(waiting, "browser-delayed-startup-finished");
        if (observing) Services.prefs.removeObserver(REVERSE_PREF, onPref);
      },
      { once: true },
    );
  },
};
