// Port of the theme's JS/quick_tabs_search.uc.js. With text selected, a hotkey
// (Ctrl+Alt+S by default) or a context-menu item opens a Quick Tab at the
// default engine's results. Falls back to a normal tab while window.QuickTabs
// (quick_tabs.uc.js) is not ported. Prefs: userchrome.quicktabs.search.*
//
// Kept as in the theme: the remote-selection fallback sends "QT:GetSelection"
// to the ContextMenu actor, which has no handler for it, so for remote pages
// the selection comes from gContextMenu only.
import type { Feature } from "../feature";

const BRANCH = "userchrome.quicktabs.search.";
const PREF = {
  enabled: "userchrome.quicktabs.search.enabled",
  key: "userchrome.quicktabs.search.key",
  modifiers: "userchrome.quicktabs.search.modifiers",
  menu: "userchrome.quicktabs.search.menu",
};
const MENU_ID = "qt-context-search-menuitem";
const KEY_ID = "qt-key-search-selection";

interface Opts {
  enabled: boolean;
  key: string;
  modifiers: string;
  menuEnabled: boolean;
}

function readOpts(): Opts {
  const o: Opts = { enabled: true, key: "S", modifiers: "accel alt", menuEnabled: true };
  try {
    o.enabled = Services.prefs.getBoolPref(PREF.enabled, o.enabled);
    o.key = Services.prefs.getStringPref(PREF.key, o.key);
    o.modifiers = Services.prefs.getStringPref(PREF.modifiers, o.modifiers);
    o.menuEnabled = Services.prefs.getBoolPref(PREF.menu, o.menuEnabled);
  } catch {
    /* keep defaults */
  }
  return o;
}

interface SearchEngine {
  getSubmission(text: string, type: null, purpose: string): { uri?: MozURI } | null;
}
const lazy = {} as {
  SearchService: { init(): Promise<void>; defaultEngine: SearchEngine | null };
  SelectionUtils: { getSelectionDetails(win: unknown): { text?: string } | null };
};
ChromeUtils.defineESModuleGetters(lazy, {
  SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs",
  SelectionUtils: "resource://gre/modules/SelectionUtils.sys.mjs",
});

async function searchUrlFor(text: string): Promise<string | null> {
  try {
    await lazy.SearchService.init();
    const engine = lazy.SearchService.defaultEngine;
    return engine?.getSubmission(text, null, "contextmenu")?.uri?.spec ?? null;
  } catch {
    return null;
  }
}

interface SearchBrowser {
  isRemoteBrowser?: boolean;
  documentGlobal?: unknown;
  browsingContext?: {
    currentWindowGlobal?: { getActor(name: string): { sendQuery(msg: string, data: object): Promise<string> } };
  };
}
interface QTWindow extends Window {
  gBrowser: TabBrowser;
  gContextMenu?: { isTextSelected?: boolean; selectedText?: string } | null;
  QuickTabs?: { open?(url: string, title: string): unknown };
  QuickTabsSearch?: unknown;
}
type XULDocument = Document & { createXULElement(tag: string): Element };

export const quickTabsSearch: Feature = {
  name: "quickTabsSearch",
  init(window) {
    const win = window as QTWindow;
    const doc = win.document as XULDocument;
    const browser = () => win.gBrowser?.selectedBrowser as unknown as SearchBrowser | null;

    const selectedText = (): string => {
      try {
        const cm = win.gContextMenu;
        if (cm?.isTextSelected && cm.selectedText) return cm.selectedText.trim();
        const b = browser();
        if (!b || !b.isRemoteBrowser) {
          return (lazy.SelectionUtils.getSelectionDetails(b?.documentGlobal ?? win)?.text ?? "").trim();
        }
      } catch {
        /* ignore */
      }
      return "";
    };
    const selectedTextRemote = async (): Promise<string> => {
      try {
        const actor = browser()?.browsingContext?.currentWindowGlobal?.getActor("ContextMenu");
        return actor ? ((await actor.sendQuery("QT:GetSelection", {})) ?? "") : "";
      } catch {
        return "";
      }
    };

    const openSearch = async (text: string): Promise<boolean> => {
      const query = (text || "").trim() || (await selectedTextRemote());
      if (!query) return false;
      const url = await searchUrlFor(query);
      if (!url) return false;
      const host = win.QuickTabs;
      if (typeof host?.open !== "function") {
        win.gBrowser.addTab(url, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        return true;
      }
      return !!host.open(url, query.length > 30 ? query.slice(0, 27) + "..." : query);
    };

    // Context-menu item, placed after the native "Search … for …" item.
    const menu = doc.getElementById("contentAreaContextMenu");
    let item: Element | null = null;
    const onPopupShowing = () => {
      if (!item) return;
      const o = readOpts();
      const cm = win.gContextMenu;
      const hidden = !o.enabled || !o.menuEnabled || !cm?.isTextSelected;
      item.toggleAttribute("hidden", hidden);
      if (!hidden && cm?.selectedText) {
        const t = cm.selectedText.trim();
        item.setAttribute(
          "label",
          t.length > 20 ? `Search in Quick Tab for "${t.slice(0, 17)}…"` : `Search in Quick Tab for "${t}"`,
        );
      }
    };
    if (menu && !doc.getElementById(MENU_ID)) {
      item = doc.createXULElement("menuitem");
      item.id = MENU_ID;
      item.setAttribute("label", "Search in Quick Tab");
      item.setAttribute("accesskey", "Q");
      item.setAttribute("hidden", "true");
      const anchor =
        doc.getElementById("context-searchselect") ||
        doc.getElementById("context-sep-selectall") ||
        menu.firstElementChild;
      if (anchor) anchor.after(item);
      else menu.appendChild(item);
      item.addEventListener("command", () => void openSearch(win.gContextMenu?.selectedText || selectedText()));
      menu.addEventListener("popupshowing", onPopupShowing);
    }

    // Hotkey: a XUL <key>, rebuilt when the prefs change.
    let keyEl: Element | null = null;
    const installHotkey = (o: Opts) => {
      keyEl?.remove();
      keyEl = null;
      if (!o.enabled) return;
      const keyset = doc.getElementById("mainKeyset") || doc.querySelector("keyset");
      if (!keyset) return;
      const k = doc.createXULElement("key");
      k.id = KEY_ID;
      k.setAttribute("key", o.key);
      if (o.modifiers) k.setAttribute("modifiers", o.modifiers);
      k.addEventListener("command", () => {
        if (readOpts().enabled) void openSearch(selectedText());
      });
      keyset.appendChild(k);
      keyEl = k;
    };
    installHotkey(readOpts());

    const onPref: MozObserver = () => {
      const o = readOpts();
      installHotkey(o);
      if (item && !o.enabled) item.setAttribute("hidden", "true");
    };
    Services.prefs.addObserver(BRANCH, onPref);

    win.QuickTabsSearch = {
      searchSelection: () => openSearch(selectedText()),
      matches: (text: string) => searchUrlFor(text),
    };

    win.addEventListener(
      "unload",
      () => {
        Services.prefs.removeObserver(BRANCH, onPref);
        menu?.removeEventListener("popupshowing", onPopupShowing);
        keyEl?.remove();
        item?.remove();
      },
      { once: true },
    );
  },
};
