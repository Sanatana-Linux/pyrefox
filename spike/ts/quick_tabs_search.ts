// TypeScript port of firefox/JS/quick_tabs_search.uc.js (spike).
(function () {
  "use strict";

  type Opts = { enabled: boolean; key: string; modifiers: string; menuEnabled: boolean };

  const lazy = {} as { SearchService: SearchServiceT; SelectionUtils: SelectionUtilsT };
  ChromeUtils.defineESModuleGetters(lazy, {
    SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs",
    SelectionUtils: "resource://gre/modules/SelectionUtils.sys.mjs",
  });

  const DEFAULT_OPTS: Opts = { enabled: true, key: "S", modifiers: "accel alt", menuEnabled: true };
  const PREF = {
    enabled: "userchrome.quicktabs.search.enabled",
    key: "userchrome.quicktabs.search.key",
    modifiers: "userchrome.quicktabs.search.modifiers",
    menu: "userchrome.quicktabs.search.menu",
  } as const;
  const MENU_ID = "qt-context-search-menuitem";
  const KEY_ID = "qt-key-search-selection";

  function readOpts(): Opts {
    const o = { ...DEFAULT_OPTS };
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

  function getSelectedText(): string {
    try {
      if (gContextMenu?.isTextSelected && gContextMenu.selectedText) {
        return gContextMenu.selectedText.trim();
      }
      const browser = gBrowser?.selectedBrowser;
      if (!browser || !browser.isRemoteBrowser) {
        const info = lazy.SelectionUtils.getSelectionDetails(browser?.documentGlobal ?? window);
        const text = (info?.text ?? "").trim();
        if (text) return text;
      }
      return "";
    } catch {
      return "";
    }
  }

  async function getSelectedTextRemote(): Promise<string> {
    try {
      const actor =
        gBrowser?.selectedBrowser?.browsingContext?.currentWindowGlobal?.getActor("ContextMenu");
      if (!actor) return "";
      const text = await actor.sendQuery("QT:GetSelection", {});
      return typeof text === "string" ? text : "";
    } catch {
      return "";
    }
  }

  async function searchUrlFor(text: string): Promise<string | null> {
    try {
      await lazy.SearchService.init();
      const engine = lazy.SearchService.defaultEngine;
      if (!engine) return null;
      return engine.getSubmission(text, null, "contextmenu")?.uri?.spec ?? null;
    } catch {
      return null;
    }
  }

  async function openSearchQuickTab(
    text: string,
    remoteFallback?: () => Promise<string>,
  ): Promise<boolean> {
    let query = (text || "").trim();
    if (!query && remoteFallback) query = (await remoteFallback()) || "";
    if (!query) return false;
    const url = await searchUrlFor(query);
    if (!url) return false;

    const host = window.QuickTabs;
    if (!host || typeof host.open !== "function") {
      gBrowser?.addTab(url, {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
      return true;
    }
    const title = query.length > 30 ? query.slice(0, 27) + "..." : query;
    return !!host.open(url, title);
  }

  function addContextMenuItem(): void {
    const menu = document.getElementById("contentAreaContextMenu");
    if (!menu) {
      setTimeout(addContextMenuItem, 500);
      return;
    }
    if (document.getElementById(MENU_ID)) return;

    const item = document.createXULElement("menuitem");
    item.id = MENU_ID;
    item.setAttribute("label", "Search in Quick Tab");
    item.setAttribute("accesskey", "Q");
    item.setAttribute("hidden", "true");

    const anchor =
      document.getElementById("context-searchselect") ||
      document.getElementById("context-sep-selectall") ||
      menu.firstElementChild;
    if (anchor?.parentNode) anchor.parentNode.insertBefore(item, anchor.nextSibling);
    else menu.appendChild(item);

    item.addEventListener("command", () => {
      const text = gContextMenu?.selectedText || getSelectedText();
      void openSearchQuickTab(text, getSelectedTextRemote);
    });

    menu.addEventListener("popupshowing", () => {
      const mi = document.getElementById(MENU_ID);
      if (!mi) return;
      const o = readOpts();
      const hasSelection = !!gContextMenu?.isTextSelected;
      mi.hidden = !o.enabled || !o.menuEnabled || !hasSelection;
      if (!mi.hidden && gContextMenu?.selectedText) {
        const t = gContextMenu.selectedText.trim();
        mi.setAttribute(
          "label",
          t.length > 20 ? `Search in Quick Tab for "${t.slice(0, 17)}…"` : `Search in Quick Tab for "${t}"`,
        );
      }
    });
  }

  let currentKeyEl: HTMLElement | null = null;
  function installHotkey(opts: Opts): void {
    currentKeyEl?.remove();
    currentKeyEl = null;
    if (!opts.enabled) return;

    const keyset = document.getElementById("mainKeyset") ?? document.querySelector("keyset");
    if (!keyset) return;

    const keyEl = document.createXULElement("key");
    keyEl.id = KEY_ID;
    keyEl.setAttribute("key", opts.key);
    if (opts.modifiers) keyEl.setAttribute("modifiers", opts.modifiers);
    keyEl.addEventListener("command", () => {
      if (!readOpts().enabled) return;
      void openSearchQuickTab(getSelectedText(), getSelectedTextRemote);
    });
    keyset.appendChild(keyEl);
    currentKeyEl = keyEl;
  }

  const prefObserver: PrefObserver = {
    observe() {
      const o = readOpts();
      installHotkey(o);
      const mi = document.getElementById(MENU_ID);
      if (mi && !o.enabled) mi.hidden = true;
    },
  };

  function init(): void {
    addContextMenuItem();
    installHotkey(readOpts());
    try {
      Services.prefs.addObserver("userchrome.quicktabs.search.", prefObserver);
    } catch {
      /* ignore */
    }
  }

  window.addEventListener("unload", () => {
    try {
      Services.prefs.removeObserver("userchrome.quicktabs.search.", prefObserver);
    } catch {
      /* ignore */
    }
    currentKeyEl?.remove();
    document.getElementById(MENU_ID)?.remove();
  });

  window.QuickTabsSearch = {
    searchSelection: () => openSearchQuickTab(getSelectedText(), getSelectedTextRemote),
    matches: (text) => searchUrlFor(text),
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else setTimeout(init, 100);
})();
