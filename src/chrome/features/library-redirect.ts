// Port of the theme's JS/libraryRedirect.uc.js. Repoints every Library entry
// point to the Library page instead of the Places organizer window or the
// downloads popup: the Library toolbar button, the app-menu Library entries,
// the History/Bookmarks "Show All" commands (menu + Ctrl+Shift+H / Ctrl+Shift+O),
// the Downloads command (Ctrl+Shift+J), and, as a catch-all,
// PlacesCommandHook.showPlacesOrganizer itself.
import type { Feature } from "../feature";

const PREF = "userchrome.library.page.enabled";
const BASE = "chrome://vaporfox/content/library/library.html";
const CLICK_TRIGGERS =
  "#library-button, #appMenu-library-button, #appMenu-libraryView-library-button, #appMenu-library-downloads-button, #appMenu-downloads-button";
const COMMAND_VIEWS: Record<string, string> = {
  "Browser:ShowAllHistory": "history",
  "Browser:ShowAllBookmarks": "bookmarks",
  "Tools:Downloads": "downloads",
};
const ORGANIZER_VIEWS: Record<string, string> = {
  History: "history",
  Downloads: "downloads",
  BookmarksMenu: "bookmarks",
  BookmarksToolbar: "bookmarks",
  UnfiledBookmarks: "bookmarks",
  AllBookmarks: "bookmarks",
};

interface Patchable {
  __vaporfoxLibraryPatched?: boolean;
}
interface LibraryWindow extends Window {
  gBrowser: TabBrowser;
  PlacesCommandHook?: Patchable & { showPlacesOrganizer(item?: string): void };
  DownloadsPanel?: Patchable & { showDownloadsHistory(): void; hidePanel?(): void };
}

const enabled = () => Services.prefs.getBoolPref(PREF, true);

function openLibrary(win: LibraryWindow, view: string | null): void {
  const url = view ? `${BASE}#${view}` : BASE;
  const system = Services.scriptSecurityManager.getSystemPrincipal();
  for (const tab of win.gBrowser.tabs) {
    if ((tab.linkedBrowser?.currentURI?.spec ?? "").startsWith(BASE)) {
      win.gBrowser.selectedTab = tab;
      try {
        tab.linkedBrowser?.loadURI(Services.io.newURI(url), { triggeringPrincipal: system });
      } catch {
        /* ignore */
      }
      win.focus();
      return;
    }
  }
  win.gBrowser.selectedTab = win.gBrowser.addTab(url, { triggeringPrincipal: system });
  win.focus();
}

/** Patch the organizer and downloads-history entry points. True once both are done. */
function patch(win: LibraryWindow): boolean {
  const hook = win.PlacesCommandHook;
  if (hook && !hook.__vaporfoxLibraryPatched) {
    hook.showPlacesOrganizer = (item?: string) => {
      if (!enabled()) return;
      openLibrary(win, (item && ORGANIZER_VIEWS[item]) || "bookmarks");
    };
    hook.__vaporfoxLibraryPatched = true;
  }
  const panel = win.DownloadsPanel;
  if (panel && !panel.__vaporfoxLibraryPatched) {
    panel.showDownloadsHistory = function () {
      if (!enabled()) return;
      this.hidePanel?.();
      openLibrary(win, "downloads");
    };
    panel.__vaporfoxLibraryPatched = true;
  }
  return !!(hook?.__vaporfoxLibraryPatched && panel?.__vaporfoxLibraryPatched);
}

export const libraryRedirect: Feature = {
  name: "libraryRedirect",
  init(window) {
    const win = window as LibraryWindow;
    const onClick = (event: Event) => {
      if (!enabled()) return;
      if (!(event.target as Element | null)?.closest?.(CLICK_TRIGGERS)) return;
      event.preventDefault();
      event.stopPropagation();
      openLibrary(win, null);
    };
    // Menu items and keyboard shortcuts route through <command> elements.
    const onCommand = (event: Event) => {
      if (!enabled()) return;
      const target = event.target as Element | null;
      const id = target?.id || target?.getAttribute?.("command") || "";
      const view = COMMAND_VIEWS[id];
      if (!view) return;
      event.preventDefault();
      event.stopPropagation();
      openLibrary(win, view);
    };
    win.addEventListener("click", onClick, true);
    win.document.addEventListener("command", onCommand, true);

    // DownloadsPanel is a lazy script getter and may not exist yet; retry briefly.
    let tries = 0;
    const timer = patch(win)
      ? 0
      : win.setInterval(() => {
          if (patch(win) || ++tries > 40) win.clearInterval(timer);
        }, 250);

    win.addEventListener(
      "unload",
      () => {
        win.clearInterval(timer);
        win.removeEventListener("click", onClick, true);
        win.document.removeEventListener("command", onCommand, true);
      },
      { once: true },
    );
  },
};
