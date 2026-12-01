// Port of the theme's JS/dropToSplit.uc.js. Drag a tab onto the left or right
// half of the content area to split it with the previously selected tab
// (gBrowser.addTabSplitView, native 2-pane split view). Also adds "Split with
// current tab" to the tab context menu. Pref: userchrome.dropToSplit.enabled.
//
// Detach-to-new-window happens on the strip's dragend, not on a content drop,
// so a capture-phase dragend listener decides the side and splits before the
// native handler runs. Firefox selects a tab on mousedown, so the split
// partner is TabSelect.detail.previousTab.
//
// Changes from the theme:
// - The theme was @onlyonce (first window only); every window gets it here.
// - The content-area drop listener is removed on unload (the theme leaked it).
import type { Feature } from "../feature";

const PREF = "userchrome.dropToSplit.enabled";
const SPLIT_PREF = "browser.tabs.splitView.enabled";
const MENU_ID = "dropToSplit-context-item";
const MENU_SEL = `#${MENU_ID}`;
const MENU_LABEL = "Split with current tab";

type Side = "left" | "right";

interface SplitTab extends MozTab {
  splitview?: unknown;
  closing?: boolean;
  _dragData?: unknown;
}
interface TabDnd {
  finishMoveTogetherSelectedTabs?(tab: SplitTab): void;
  finishAnimateTabMove?(): void;
  _resetTabsAfterDrop?(tab: SplitTab): void;
  _tabDropIndicator?: { hidden: boolean } | null;
}
interface SplitBrowser {
  tabs: SplitTab[];
  selectedTab: SplitTab;
  tabContainer?: (HTMLElement & { tabDragAndDrop?: TabDnd }) | null;
  addTabSplitView?(tabs: SplitTab[], opts: object): unknown;
}
interface MenuSection {
  items: (string | string[])[];
}
interface TabContextMenuT {
  contextTab?: SplitTab | null;
  MENU_SECTIONS?: Record<string, { tabContextMenu?: MenuSection[] } | undefined>;
  _tabContextMenuArranged?: boolean;
  _ensureMenuArranged?(menu: Element): void;
}
interface SplitWindow extends Window {
  gBrowser: TabBrowser;
  TabContextMenu?: TabContextMenuT;
}
type XULDocument = Document & { createXULElement(tag: string): Element };

const prefOn = () => Services.prefs.getBoolPref(PREF, true);
const splitViewOn = () => Services.prefs.getBoolPref(SPLIT_PREF, true);

export const dropToSplit: Feature = {
  name: "dropToSplit",
  init(window) {
    const win = window as SplitWindow;
    const doc = win.document as XULDocument;
    const gb = () => win.gBrowser as unknown as SplitBrowser;
    const xul = (tag: string) => doc.createXULElement(tag) as HTMLElement;

    let draggedTab: SplitTab | null = null;
    let previousTab: SplitTab | null = null;
    let dropSide: Side | null = null;
    let overlay: HTMLElement | null = null;
    let menu: Element | null = null;
    let menuTimer = 0;
    let strip: HTMLElement | null = null;
    let content: HTMLElement | null = null;
    let waiting: MozObserver | null = null;

    const onDragStart = (e: Event) => {
      draggedTab = ((e.target as Element | null)?.closest?.("tab") as SplitTab | null) ?? null;
    };
    const onTabSelect = (e: Event) => {
      const prev = (e as CustomEvent<{ previousTab?: SplitTab }>).detail?.previousTab;
      if (prev && prev !== gb().selectedTab) previousTab = prev;
    };

    const findPartner = (tab: SplitTab | null | undefined): SplitTab | null => {
      if (!tab) return null;
      const usable = (t: SplitTab | null | undefined): t is SplitTab =>
        !!t && t !== tab && t.isConnected && !t.pinned && !t.hidden && !t.closing;
      if (usable(previousTab)) return previousTab;
      return gb().tabs.find(usable) ?? null;
    };

    /* ---------------------------------------------------------- overlay */
    const buildOverlay = (): HTMLElement | null => {
      const tabbox = doc.getElementById("tabbrowser-tabbox");
      if (!tabbox) return null;
      const o = xul("vbox");
      o.id = "dropToSplitOverlay";
      o.setAttribute("hidden", "true");
      o.setAttribute("pack", "center");
      const row = xul("hbox");
      row.setAttribute("flex", "1");
      row.style.cssText = "display:flex;flex:1;pointer-events:none;";
      const zone = (label: string, side: Side) => {
        const z = xul("vbox");
        z.className = "dropToSplitZone";
        z.setAttribute("data-side", side);
        z.setAttribute("flex", "1");
        z.setAttribute("pack", "center");
        z.setAttribute("align", "center");
        z.style.cssText =
          "flex:1;display:flex;align-items:center;justify-content:center;" +
          "background:rgba(20,120,255,0.12);border:2px dashed rgba(120,180,255,0.55);margin:4px;border-radius:8px;";
        const l = xul("label");
        l.setAttribute("value", label);
        l.style.cssText = "color:#bcd6ff;font-size:1.1em;pointer-events:none;";
        z.appendChild(l);
        return z;
      };
      row.append(zone("◀ Split left", "left"), zone("Split right ▶", "right"));
      o.appendChild(row);
      o.style.cssText = "position:relative;display:flex;pointer-events:none;background:transparent;z-index:5;";
      tabbox.appendChild(o);
      return o;
    };
    const showOverlay = () => {
      overlay ??= buildOverlay();
      overlay?.removeAttribute("hidden");
    };
    const hideOverlay = () => overlay?.setAttribute("hidden", "true");

    const panelsRect = () => doc.getElementById("tabbrowser-tabpanels")?.getBoundingClientRect() ?? null;
    const sideFromClientX = (x: number): Side | null => {
      const r = panelsRect();
      if (!r || x < r.left || x > r.right) return null;
      return x < r.left + r.width / 2 ? "left" : "right";
    };

    const onDragOver = (e: Event) => {
      if (!draggedTab || !prefOn()) return;
      const { clientX, clientY } = e as DragEvent;
      const r = panelsRect();
      if (!r) return;
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) {
        dropSide = null;
        hideOverlay();
        return;
      }
      showOverlay();
      dropSide = sideFromClientX(clientX);
    };

    /* ----------------------------------------------------------- split */
    // addTabSplitView no-ops when the flag is off, a tab is pinned, or both
    // tabs already share a split view.
    const addSplitView = (tabs: SplitTab[], opts: { insertBefore?: SplitTab; trigger?: string }) => {
      if (!splitViewOn()) return null;
      try {
        return gb().addTabSplitView?.(tabs, opts) ?? null;
      } catch {
        return null;
      }
    };
    const doSplit = (side: Side) => {
      const tab = draggedTab;
      const other = findPartner(tab);
      if (!tab || !other || tab.splitview || tab.pinned || other.pinned) return;
      // Order determines left/right in the native split view.
      addSplitView(side === "left" ? [tab, other] : [other, tab], { insertBefore: other, trigger: "drop" });
    };

    // Native handle_dragend() does this cleanup before deciding to detach; our
    // capture listener stops that handler, so run it here.
    const finishNativeDrag = (tab: SplitTab) => {
      const dnd = gb().tabContainer?.tabDragAndDrop;
      try {
        dnd?.finishMoveTogetherSelectedTabs?.(tab);
        dnd?.finishAnimateTabMove?.();
        dnd?._resetTabsAfterDrop?.(tab);
        if (dnd?._tabDropIndicator) dnd._tabDropIndicator.hidden = true;
      } catch {
        /* best effort */
      }
      delete tab._dragData;
    };

    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    const onDragEnd = (e: Event) => {
      const side = dropSide;
      const tab = draggedTab;
      hideOverlay();
      dropSide = null;
      if (tab && side && prefOn()) {
        finishNativeDrag(tab);
        doSplit(side);
        stop(e);
      }
      draggedTab = null;
    };
    // A tab drop should not fire on content, but handle it if it does.
    const onDrop = (e: Event) => {
      if (!draggedTab || !prefOn()) return;
      hideOverlay();
      const side = dropSide || sideFromClientX((e as DragEvent).clientX);
      if (side) {
        doSplit(side);
        stop(e);
      }
      dropSide = null;
      draggedTab = null;
    };

    /* ---------------------------------------------------- context menu */
    // An item #tabContextMenu's MenuSectionLayout doesn't know makes arrange()
    // throw, so register it in both layouts and re-arrange.
    const registerInLayout = (m: Element) => {
      const tcm = win.TabContextMenu;
      if (!tcm?.MENU_SECTIONS) return;
      for (const layout of [tcm.MENU_SECTIONS.classic, tcm.MENU_SECTIONS.altstructure]) {
        const sections = layout?.tabContextMenu;
        if (!sections) continue;
        const target =
          sections.find((s) =>
            s.items.some((i) =>
              Array.isArray(i) ? i.includes("#context_moveTabToSplitView") : i === "#context_moveTabToSplitView",
            ),
          ) || sections[sections.length - 1];
        if (target && !target.items.includes(MENU_SEL)) target.items.push(MENU_SEL);
      }
      tcm._tabContextMenuArranged = false;
      tcm._ensureMenuArranged?.(m);
    };
    const onMenuShowing = () => {
      const item = doc.getElementById(MENU_ID);
      const tab = win.TabContextMenu?.contextTab;
      item?.toggleAttribute(
        "hidden",
        !(tab && splitViewOn() && !tab.pinned && !tab.splitview && findPartner(tab)),
      );
    };
    const buildMenuItem = () => {
      const m = doc.getElementById("tabContextMenu");
      if (!m) {
        menuTimer = win.setTimeout(buildMenuItem, 500);
        return;
      }
      if (doc.getElementById(MENU_ID)) return;
      const item = doc.createXULElement("menuitem");
      item.id = MENU_ID;
      item.setAttribute("label", MENU_LABEL);
      item.addEventListener("command", () => {
        const tab = win.TabContextMenu?.contextTab;
        const other = findPartner(tab);
        if (tab && other) addSplitView([tab, other], { insertBefore: tab, trigger: "context" });
      });
      const anchor = m.querySelector("#context_moveSplitViewToNewGroup, #context_unPinTab");
      m.insertBefore(item, anchor ? anchor.nextSibling : null);
      registerInLayout(m);
      m.addEventListener("popupshowing", onMenuShowing);
      menu = m;
    };

    /* ------------------------------------------------------- lifecycle */
    const start = () => {
      strip = gb().tabContainer ?? null;
      content = doc.getElementById("browser");
      if (!strip || !content) return;
      strip.addEventListener("dragstart", onDragStart, true);
      strip.addEventListener("dragend", onDragEnd, true);
      strip.addEventListener("TabSelect", onTabSelect, true);
      content.addEventListener("dragover", onDragOver, true);
      content.addEventListener("drop", onDrop, true);
      buildMenuItem();
    };
    if (gb()?.tabContainer) {
      start();
    } else {
      waiting = (subject, topic) => {
        if (subject !== win || !gb()?.tabContainer) return;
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
        win.clearTimeout(menuTimer);
        strip?.removeEventListener("dragstart", onDragStart, true);
        strip?.removeEventListener("dragend", onDragEnd, true);
        strip?.removeEventListener("TabSelect", onTabSelect, true);
        content?.removeEventListener("dragover", onDragOver, true);
        content?.removeEventListener("drop", onDrop, true);
        menu?.removeEventListener("popupshowing", onMenuShowing);
      },
      { once: true },
    );
  },
};
