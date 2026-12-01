// Port of the theme's JS/openLinkInUnloadedTab.uc.js (aminomancer, 1.5.7).
// Adds "Open ... in New Unloaded Tab" items that open a background tab without
// loading it: on links in the content-area context menu, in the places
// context menu (bookmarks toolbar/menu, bookmarks and history sidebars) and in
// the synced-tabs sidebar menu. The tab title comes from history/bookmarks,
// else from the link text
// (userChrome.openLinkInUnloadedTab.use_link_text_as_tab_title_when_unknown).
//
// Changes from the theme:
// - The theme also ran inside the sidebar documents and the Library window
//   (places.xhtml). This bundle only loads in browser.xhtml, so the bookmarks
//   and history sidebars are reached through #sidebar's document on
//   SidebarShown. The Library window is not covered (libraryRedirect replaces
//   it).
// - Sidebar items open in the sidebar's own browser window instead of
//   BrowserWindowTracker's top window.
// - PlacesUtils.promiseFaviconData is gone in Firefox 161; the icon comes from
//   PlacesUtils.favicons.getFaviconForPage(uri, 256).dataURI.
// - A failed icon fetch no longer calls readAsDataURL(undefined) (which threw).
// - No window.unloadedTabMenu global.
import type { Feature } from "../feature";

const L10N = {
  openAll: "Open All in Unloaded Tabs",
  openBookmark: "Open in New Unloaded Tab",
  openLink: "Open Link in New Unloaded Tab",
  accessKey: "u",
};
const TITLE_PREF = "userChrome.openLinkInUnloadedTab.use_link_text_as_tab_title_when_unknown";
const SIDEBAR_URLS = [
  "chrome://browser/content/places/bookmarksSidebar.xhtml",
  "chrome://browser/content/places/historySidebar.xhtml",
];
const CONTENT_ITEM_ID = "context-openlinkinunloadedtab";

type MenuItem = Element & { disabled: boolean; hidden: boolean };
type XULDocument = Document & { createXULElement(tag: string): Element };

interface PlacesNode {
  uri: string;
  title: string;
  icon?: string | null;
  childCount: number;
  containerOpen: boolean;
  parentResult: { suppressNotifications: boolean };
  getChild(i: number): PlacesNode;
}
interface PlacesView {
  selectedNode?: PlacesNode | null;
  selectedNodes?: PlacesNode[] | null;
  result: { root: PlacesNode };
}
interface PlacesScope {
  PlacesUtils: {
    nodeIsContainer(node: unknown): boolean;
    nodeIsURI(node: unknown): boolean;
    getContainerNodeWithOptions(node: unknown, excludeItems: boolean, expandQueries: boolean): PlacesNode;
    favicons: { getFaviconForPage(uri: MozURI, width?: number): Promise<{ dataURI?: MozURI | null } | null> };
    history: {
      getNewQueryOptions(): { queryType: number; maxResults: number };
      getNewQuery(): { uri: MozURI | null };
      executeQuery(query: unknown, options: unknown): { root: PlacesNode };
    };
  };
  PlacesUIUtils: { getViewForNode(node: Node): PlacesView | null };
}
type TabParams = {
  triggeringPrincipal?: unknown;
  skipAnimation?: boolean;
  bulkOrderedOpen?: boolean;
  noInitialLabel?: boolean;
  [key: string]: unknown;
};
interface UnloadedTab extends MozTab {
  lastAccessed?: number;
  userContextId?: number;
  ownerGlobal?: { gBrowser?: UnloadedBrowser } | null;
}
interface UnloadedBrowser {
  selectedTab: UnloadedTab;
  selectedBrowser?: { contentPrincipal?: unknown } | null;
  addTab(url: string | null, params: TabParams): UnloadedTab;
  getTabForBrowser(browser: unknown): MozTab | null;
  setIcon(tab: MozTab, url: string, originalURL: null, principal: unknown): void;
}
interface ContextMenuT {
  linkURL: string;
  linkTextStr?: string;
  onSaveableLink?: boolean;
  onPlainTextLink?: boolean;
  linkURI?: { host?: string } | null;
  contentData?: { principal?: { host?: string } | null } | null;
  browser?: unknown;
  showItem(id: string, show: boolean): void;
  _openLinkInParameters(extra: object): TabParams;
}
interface SyncedStore {
  data: { tabs?: SyncedTab[] }[];
  _selectedRow: number[];
}
type UnloadedWindow = Window &
  PlacesScope & {
    gBrowser: TabBrowser;
    gContextMenu?: ContextMenuT | null;
    gBrowserInit?: { delayedStartupFinished?: boolean };
    SessionStore: { setTabState(tab: MozTab, state: object): void };
  };
interface OpenItem {
  url?: string;
  uri?: string;
  title?: string | null;
  icon?: string | null;
}
interface OpenParams {
  fromContent?: boolean;
  linkText?: string;
  bulkOpen?: boolean;
  syncedTabs?: boolean;
  inBrowserDoc?: boolean;
}
type Open = (item: OpenItem, params?: OpenParams) => void;

const QO = Ci.nsINavHistoryQueryOptions as { QUERY_TYPE_BOOKMARKS: number; QUERY_TYPE_HISTORY: number };
const lazy = {} as { E10SUtils: { serializePrincipal(principal: unknown): string } };
ChromeUtils.defineESModuleGetters(lazy, { E10SUtils: "resource://gre/modules/E10SUtils.sys.mjs" });

const useLinkTitle = () => Services.prefs.getBoolPref(TITLE_PREF, true);

function createItem(doc: Document, attrs: Record<string, string>): MenuItem {
  const el = (doc as XULDocument).createXULElement("menuitem");
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el as MenuItem;
}
const hiddenItem = (id: string, label: string) => ({
  id,
  label,
  accesskey: L10N.accessKey,
  disabled: "true",
  hidden: "true",
});

function getInfo(scope: PlacesScope, uri: MozURI, queryType: number): { title?: string; icon?: string | null } | null {
  try {
    const H = scope.PlacesUtils.history;
    const options = H.getNewQueryOptions();
    options.queryType = queryType;
    options.maxResults = 1;
    const query = H.getNewQuery();
    query.uri = uri;
    const { root } = H.executeQuery(query, options);
    root.containerOpen = true;
    try {
      if (!root.childCount) return null;
      const child = root.getChild(0);
      return { title: child.title, icon: child.icon };
    } finally {
      root.containerOpen = false;
    }
  } catch {
    return null;
  }
}

async function openTab(win: UnloadedWindow, item: OpenItem, params: OpenParams = {}): Promise<void> {
  const url = item.url || item.uri;
  if (!url) return;
  const gb = win.gBrowser as unknown as UnloadedBrowser;
  const cm = win.gContextMenu ?? null;

  let tabParams: TabParams = {};
  if (params.fromContent && cm) {
    tabParams = cm._openLinkInParameters({ userContextId: gb.selectedTab.userContextId });
  } else {
    if (params.bulkOpen) tabParams = { skipAnimation: true, bulkOrderedOpen: true };
    tabParams.triggeringPrincipal =
      params.inBrowserDoc && !params.syncedTabs
        ? gb.selectedBrowser?.contentPrincipal
        : Services.scriptSecurityManager.getSystemPrincipal();
  }
  tabParams.noInitialLabel = true;

  const tab = gb.addTab(null, tabParams);
  const uri = Services.io.newURI(url);
  const info = getInfo(win, uri, QO.QUERY_TYPE_HISTORY) || getInfo(win, uri, QO.QUERY_TYPE_BOOKMARKS);
  const tentativeIcon = item.icon || info?.icon;
  win.SessionStore.setTabState(tab, {
    entries: [
      {
        url,
        title: item.title || info?.title || (useLinkTitle() && params.linkText) || undefined,
        triggeringPrincipal_base64: lazy.E10SUtils.serializePrincipal(tabParams.triggeringPrincipal),
      },
    ],
    lastAccessed: tab.lastAccessed,
  });

  // The icon can only be set once the tab starts restoring.
  let iconURL: string | null = null;
  let ready = false;
  const maybeSetIcon = () => {
    if (iconURL && ready) (tab.ownerGlobal?.gBrowser ?? gb).setIcon(tab, iconURL, null, tabParams.triggeringPrincipal);
  };
  tab.addEventListener(
    "SSTabRestoring",
    () => {
      ready = true;
      maybeSetIcon();
    },
    { once: true },
  );

  let favicon: string | undefined;
  try {
    favicon = (await win.PlacesUtils.favicons.getFaviconForPage(uri, 256))?.dataURI?.spec;
  } catch {
    /* no icon stored */
  }
  if (favicon) {
    iconURL = favicon;
    maybeSetIcon();
    return;
  }
  if (!tentativeIcon) return;
  try {
    const blob = await (await fetch(tentativeIcon)).blob();
    const reader = new FileReader();
    reader.onloadend = () => {
      iconURL = typeof reader.result === "string" ? reader.result : null;
      maybeSetIcon();
    };
    reader.readAsDataURL(blob);
  } catch {
    // Same-site link: borrow the current tab's icon.
    if (params.fromContent && cm && cm.linkURI?.host === cm.contentData?.principal?.host) {
      iconURL = gb.getTabForBrowser(cm.browser)?.image || null;
      maybeSetIcon();
    }
  }
}

/** Add the unloaded-tab items to a document's #placesContext. */
function installPlaces(scope: PlacesScope, doc: Document, open: Open, inBrowserDoc: boolean): (() => void) | null {
  const menu = doc.getElementById("placesContext");
  const openNewTab = doc.getElementById("placesContext_open:newtab") as MenuItem | null;
  const openAllLinks = doc.getElementById("placesContext_openLinks:tabs") as MenuItem | null;
  if (!menu || !openNewTab || !openAllLinks || doc.getElementById("placesContext_open:unloaded")) return null;
  const openContainer = doc.getElementById("placesContext_openContainer:tabs") as MenuItem | null;
  const openBookmarkContainer = doc.getElementById("placesContext_openBookmarkContainer:tabs") as MenuItem | null;
  const openBookmarkLinks = doc.getElementById("placesContext_openBookmarkLinks:tabs") as MenuItem | null;
  const params: OpenParams = { inBrowserDoc };

  const viewFor = (popup: Element | null): PlacesView | null => {
    const trigger = (popup as (Element & { triggerNode?: Node | null }) | null)?.triggerNode;
    return trigger ? scope.PlacesUIUtils.getViewForNode(trigger) : null;
  };
  const openSelected = (popup: Element | null) => {
    const view = viewFor(popup);
    if (!view) return;
    const P = scope.PlacesUtils;
    const folder = view.selectedNode || view.selectedNodes || view.result.root;
    let items: OpenItem[] = [];
    if (!Array.isArray(folder) && P.nodeIsContainer(folder)) {
      const root = P.getContainerNodeWithOptions(folder, false, true);
      const result = root.parentResult;
      const wasOpen = root.containerOpen;
      let suppressed = false;
      if (!wasOpen) {
        suppressed = result.suppressNotifications;
        if (!suppressed) result.suppressNotifications = true;
        root.containerOpen = true;
      }
      for (let i = 0; i < root.childCount; ++i) {
        const child = root.getChild(i);
        if (P.nodeIsURI(child)) items.push({ url: child.uri, title: child.title, icon: child.icon });
      }
      if (!wasOpen) {
        root.containerOpen = false;
        if (!suppressed) result.suppressNotifications = false;
      }
    } else {
      items = Array.isArray(folder) ? folder : [folder];
    }
    for (const item of items) open(item, { ...params, bulkOpen: true });
  };

  const openUnloaded = createItem(doc, hiddenItem("placesContext_open:unloaded", L10N.openBookmark));
  openUnloaded.addEventListener("command", (e) => {
    const node = viewFor((e.target as Element).parentElement)?.selectedNode;
    if (node) open(node, params);
  });
  openNewTab.after(openUnloaded);

  const openAllUnloaded = createItem(doc, hiddenItem("placesContext_openContainer:unloaded", L10N.openAll));
  openAllUnloaded.addEventListener("command", (e) => openSelected((e.target as Element).parentElement));
  openContainer?.after(openAllUnloaded);

  const openAllLinksUnloaded = createItem(doc, hiddenItem("placesContext_openLinks:unloaded", L10N.openAll));
  openAllLinksUnloaded.addEventListener("command", (e) => openSelected((e.target as Element).parentElement));
  openAllLinks.after(openAllLinksUnloaded);

  // Mirror the native items' state.
  const onShowing = (e: Event) => {
    if (e.target !== menu) return;
    openAllUnloaded.disabled = !!(openContainer?.disabled && openBookmarkContainer?.disabled && openBookmarkLinks?.disabled);
    openAllUnloaded.hidden = !!(openContainer?.hidden && openBookmarkContainer?.hidden && openBookmarkLinks?.hidden);
    openAllLinksUnloaded.disabled = !!openAllLinks.disabled;
    openAllLinksUnloaded.hidden = !!openAllLinks.hidden;
    openUnloaded.disabled = !!openNewTab.disabled;
    openUnloaded.hidden = !!openNewTab.hidden;
  };
  menu.addEventListener("popupshowing", onShowing);
  return () => menu.removeEventListener("popupshowing", onShowing);
}

export const openLinkInUnloadedTab: Feature = {
  name: "openLinkInUnloadedTab",
  init(window) {
    const win = window as UnloadedWindow;
    const doc = win.document;
    const open: Open = (item, params) =>
      void openTab(win, item, params).catch((e) => console.error("[vaporfox] openLinkInUnloadedTab:", e));
    const cleanups: (() => void)[] = [];

    const start = () => {
      if (!Services.prefs.prefHasUserValue(TITLE_PREF)) {
        (Services.prefs as unknown as { setBoolPref(n: string, v: boolean): void }).setBoolPref(TITLE_PREF, true);
      }

      const placesCleanup = installPlaces(win, doc, open, true);
      if (placesCleanup) cleanups.push(placesCleanup);

      // Bookmarks and history sidebars have their own #placesContext.
      const sidebarDocs = new WeakSet<Document>();
      const onSidebarShown = () => {
        const browser = doc.getElementById("sidebar") as (Element & { contentDocument?: Document | null }) | null;
        const sdoc = browser?.contentDocument;
        const swin = sdoc?.defaultView as (Window & PlacesScope) | null | undefined;
        if (!sdoc || !swin || sidebarDocs.has(sdoc)) return;
        if (!SIDEBAR_URLS.some((u) => sdoc.location.href.startsWith(u))) return;
        sidebarDocs.add(sdoc);
        installPlaces(swin, sdoc, open, false);
      };
      doc.addEventListener("SidebarShown", onSidebarShown);
      cleanups.push(() => doc.removeEventListener("SidebarShown", onSidebarShown));
      onSidebarShown();

      // Synced-tabs sidebar context menu (lives in browser.xhtml).
      const synced = doc.getElementById("SyncedTabsSidebarContext");
      const syncedOpenAll = synced?.querySelector("#syncedTabsOpenAllInTabs") as MenuItem | null | undefined;
      const syncedOpenTab = synced?.querySelector("#syncedTabsOpenSelectedInTab") as MenuItem | null | undefined;
      if (synced && syncedOpenAll && syncedOpenTab && !doc.getElementById("syncedTabsOpenUnloaded")) {
        let syncedReady = false;
        const store = (): SyncedStore | null => {
          const browser = doc.getElementById("sidebar") as
            | (Element & {
                contentWindow?: { syncedTabsDeckComponent?: { tabListComponent?: { _store?: SyncedStore } } } | null;
              })
            | null;
          return browser?.contentWindow?.syncedTabsDeckComponent?.tabListComponent?._store ?? null;
        };
        const allItem = createItem(doc, hiddenItem("syncedTabsOpenAllUnloaded", L10N.openAll));
        allItem.addEventListener("command", () => {
          const s = store();
          if (!syncedReady || !s || s._selectedRow[0] < 0) return;
          for (const t of s.data[s._selectedRow[0]]?.tabs ?? []) open(t, { bulkOpen: true, syncedTabs: true });
        });
        syncedOpenAll.after(allItem);
        const oneItem = createItem(doc, hiddenItem("syncedTabsOpenUnloaded", L10N.openBookmark));
        oneItem.addEventListener("command", () => {
          const s = store();
          if (!syncedReady || !s || s._selectedRow[1] < 0) return;
          const t = s.data[s._selectedRow[0]]?.tabs?.[s._selectedRow[1]];
          if (t) open(t, { syncedTabs: true });
        });
        syncedOpenTab.after(oneItem);
        const onSyncedShowing = (e: Event) => {
          if (e.target !== synced) return;
          syncedReady = true;
          allItem.disabled = !!syncedOpenAll.disabled;
          allItem.hidden = !!syncedOpenAll.hidden;
          oneItem.disabled = !!syncedOpenTab.disabled;
          oneItem.hidden = !!syncedOpenTab.hidden;
        };
        synced.addEventListener("popupshowing", onSyncedShowing);
        cleanups.push(() => synced.removeEventListener("popupshowing", onSyncedShowing));
      }

      // Content-area context menu, after "Open Link in New Tab".
      const content = doc.getElementById("contentAreaContextMenu");
      const openLinkInTab = doc.getElementById("context-openlinkintab");
      if (content && openLinkInTab && !doc.getElementById(CONTENT_ITEM_ID)) {
        const item = createItem(doc, {
          id: CONTENT_ITEM_ID,
          label: L10N.openLink,
          accesskey: L10N.accessKey,
          hidden: "true",
        });
        item.addEventListener("command", () => {
          const cm = win.gContextMenu;
          if (cm) open({ url: cm.linkURL }, { fromContent: true, linkText: cm.linkTextStr });
        });
        openLinkInTab.after(item);
        const onShowing = (e: Event) => {
          if (e.target !== content) return;
          const cm = win.gContextMenu;
          cm?.showItem(CONTENT_ITEM_ID, !!(cm.onSaveableLink || cm.onPlainTextLink));
        };
        const onHidden = (e: Event) => {
          if ((e as Event & { originalTarget?: EventTarget }).originalTarget === content) item.hidden = true;
        };
        content.addEventListener("popupshowing", onShowing);
        content.addEventListener("popuphidden", onHidden);
        cleanups.push(() => {
          content.removeEventListener("popupshowing", onShowing);
          content.removeEventListener("popuphidden", onHidden);
        });
      }
    };

    let waiting = false;
    const onDelayed: MozObserver = (subject, topic) => {
      if (subject !== win) return;
      Services.obs.removeObserver(onDelayed, topic);
      waiting = false;
      start();
    };
    if (win.gBrowserInit?.delayedStartupFinished) {
      start();
    } else {
      waiting = true;
      Services.obs.addObserver(onDelayed, "browser-delayed-startup-finished");
    }

    win.addEventListener(
      "unload",
      () => {
        if (waiting) Services.obs.removeObserver(onDelayed, "browser-delayed-startup-finished");
        for (const c of cleanups) c();
      },
      { once: true },
    );
  },
};
