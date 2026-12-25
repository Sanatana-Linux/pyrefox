// Workspace switching, tab visibility, lifecycle, and the public API.
// Port of the relevant parts of aph-browser/aph's branding/src/workspaces/
// (MPL-2.0); see README.md.
//
// The original split this across 40-visibility-groups.js, 60-indicator-switch.js,
// 80-lifecycle.js, 90-routing.js and 110-chrome-init.js with shared globals.
// This keeps the same behavior but as one controller bound to one window.
import { WORKSPACE_IDS, isValidId, type WorkspaceId, type WorkspacesApi } from "./api";
import { WorkspaceState, type WsTab } from "./state";

interface TabOpenEvent extends Event {
  target: WsTab;
  detail?: { adoptedTab?: MozTab | null };
}

function isGroupCollapsed(tab: WsTab): boolean {
  try {
    return !!tab.group?.collapsed;
  } catch {
    return false;
  }
}

function expandGroup(tab: WsTab): void {
  try {
    if (tab.group?.collapsed) tab.group.collapsed = false;
  } catch {
    /* not grouped */
  }
}

function tabUrl(tab: WsTab): string {
  try {
    return tab.linkedBrowser?.currentURI?.spec ?? "";
  } catch {
    return "";
  }
}

export class WorkspaceController {
  readonly state: WorkspaceState;
  private destroyed = false;
  private readonly cleanups: Array<() => void> = [];

  constructor(win: Window) {
    this.state = new WorkspaceState(win);
  }

  get win(): Window {
    return this.state.win;
  }

  get gBrowser() {
    return this.state.gBrowser;
  }

  // --- visibility ---------------------------------------------------------

  private show(tab: WsTab): void {
    if (!tab.hidden) return;
    try {
      this.gBrowser.showTab?.(tab);
    } catch {
      try {
        tab.hidden = false;
        tab.removeAttribute("hidden");
      } catch {
        /* dead tab */
      }
    }
  }

  private hide(tab: WsTab): void {
    if (tab.hidden || tab.closing || tab.pinned) return;
    if (this.gBrowser.selectedTab === tab) return;
    try {
      const gb = this.gBrowser as unknown as { hideTab?(t: WsTab): void };
      if (typeof gb.hideTab === "function") gb.hideTab(tab);
      else {
        tab.hidden = true;
        tab.setAttribute("hidden", "true");
      }
    } catch {
      try {
        tab.hidden = true;
        tab.setAttribute("hidden", "true");
      } catch {
        /* dead tab */
      }
    }
  }

  private resolveTarget(target: WorkspaceId, tabs: WsTab[]): WsTab | null {
    const candidates = [this.state.lastSelected.get(target), ...tabs];
    let fallback: WsTab | null = null;
    for (const tab of candidates) {
      if (!tab || tab.closing || !tabs.includes(tab)) continue;
      if (this.state.wsOf(tab) !== target) continue;
      if (!isGroupCollapsed(tab)) return tab;
      if (!fallback) fallback = tab;
    }
    return fallback;
  }

  reconcile(target: WorkspaceId = this.state.current): void {
    const tabs = this.state.tabs();
    let focus = this.resolveTarget(target, tabs);

    if (!focus) {
      // Empty workspace: create a fresh tab in the right container.
      focus = this.openBoundTab("about:newtab", target);
      if (!focus) return;
    }

    // Unhide/focus target before hiding others, because hiding the selected
    // tab is refused and a hidden tab may not accept selection.
    expandGroup(focus);
    this.show(focus);
    try {
      const selected = this.gBrowser.selectedTab;
      if (!selected || selected.closing || this.state.wsOf(selected) !== target) {
        this.gBrowser.selectedTab = focus;
      }
      // Selection can fail silently when the tab was still hidden; retry once.
      const now = this.gBrowser.selectedTab;
      if (now !== focus && (!now || now.closing || this.state.wsOf(now) !== target)) {
        this.show(focus);
        this.gBrowser.selectedTab = focus;
      }
    } catch (e) {
      console.warn("[pyrefox] workspaces: failed to select focus tab:", e);
    }

    for (const tab of tabs) {
      if (tab.closing) continue;
      const tagged = this.state.rawWs(tab);
      // A tab with no tag is still being restored; leave it visible until the
      // restore path stamps it, otherwise it gets stuck hidden forever.
      if (!tagged) continue;
      if (tab.pinned || tagged === target) this.show(tab);
      else this.hide(tab);
    }

    const selected = this.gBrowser.selectedTab;
    if (selected && !selected.closing && this.state.wsOf(selected) === target) {
      this.state.lastSelected.set(target, selected);
    } else {
      this.state.lastSelected.set(target, focus);
    }
  }

  // --- switching ----------------------------------------------------------

  switchTo(id: WorkspaceId): void {
    if (!isValidId(id) || id === this.state.current) return;

    const tabs = this.state.tabs();
    const selected = this.gBrowser.selectedTab;
    if (selected && !selected.closing && this.state.wsOf(selected) === this.state.current) {
      this.state.lastSelected.set(this.state.current, selected);
    }

    this.state.current = id;
    this.stampWindow(id);
    this.reconcile(id);
    // Reveal the newly selected tab instantly. A workspace switch jumps across
    // the whole strip; stock's smooth reveal would scroll the list under the eye.
    this.revealSelectionInstant();
    this.state.emit();
  }

  cycle(dir: 1 | -1): void {
    const ids = this.state.activeIds();
    if (ids.length < 2) return;
    const idx = ids.indexOf(this.state.current);
    const next = ids[(idx + dir + ids.length) % ids.length]!;
    this.switchTo(next);
  }

  private stampWindow(id: WorkspaceId): void {
    try {
      this.gBrowser.tabContainer?.setAttribute("data-pyrefox-ws", id);
      this.win.document.documentElement?.setAttribute("data-pyrefox-ws", id);
    } catch {
      /* cosmetic */
    }
    try {
      this.state.ss.setCustomWindowValue(this.win, "pyrefox.workspace", id);
    } catch {
      /* session value is best-effort */
    }
  }

  private revealSelectionInstant(): void {
    try {
      const tab = this.gBrowser.selectedTab as unknown as { scrollIntoView?(o?: object): void } | null;
      tab?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "instant" });
    } catch {
      /* no-op */
    }
  }

  // --- tab operations -----------------------------------------------------

  openBoundTab(url = "about:newtab", wsArg?: WorkspaceId): WsTab | null {
    const ws = isValidId(wsArg) ? wsArg : this.state.current;
    const container = this.state.getContainer(ws);
    const opts: { userContextId?: number } = {};
    if (container > 0) opts.userContextId = container;
    try {
      const tab = this.gBrowser.addTrustedTab(url, opts);
      try {
        this.gBrowser.ungroupTab?.(tab);
      } catch {
        /* leave grouped if ungroup is unavailable */
      }
      this.state.setWs(tab, ws);
      this.show(tab);
      this.gBrowser.selectedTab = tab;
      return tab;
    } catch (e) {
      console.error("[pyrefox] workspaces: failed to open tab:", e);
      return null;
    }
  }

  openTempTab(url = "about:newtab"): void {
    const ws = this.state.current;
    try {
      const svc = (globalThis as unknown as {
        ContextualIdentityService?: {
          create(name: string, icon: string, color: string): { userContextId: number };
          remove(id: number): void;
        };
      }).ContextualIdentityService;
      if (!svc) throw new Error("ContextualIdentityService unavailable");
      const identity = svc.create(`Tmp ${Date.now() % 100000}`, "fingerprint", "purple");
      const tab = this.gBrowser.addTrustedTab(url, { userContextId: identity.userContextId });
      try {
        this.gBrowser.ungroupTab?.(tab);
      } catch {
        /* ignore */
      }
      this.state.setWs(tab, ws);
      this.show(tab);
      this.gBrowser.selectedTab = tab;

      // Remove the disposable container once its last tab is gone.
      const id = identity.userContextId;
      const cleanup = () => {
        this.win.setTimeout(() => {
          try {
            const stillUsed = this.state.tabs().some((t) => t.userContextId === id);
            if (!stillUsed) svc.remove(id);
          } catch {
            /* best-effort */
          }
        }, 100);
      };
      this.win.addEventListener("TabClose", cleanup);
      this.cleanups.push(() => this.win.removeEventListener("TabClose", cleanup));
    } catch (e) {
      console.warn("[pyrefox] workspaces: temp container unavailable, opening plain tab:", e);
      this.openBoundTab(url, ws);
    }
  }

  sendTabTo(tab: MozTab, target: WorkspaceId): void {
    if (!isValidId(target) || target === this.state.current) return;
    const t = tab as WsTab;
    if (t.closing) return;

    // Move the whole multiselection when the tab is part of it, so a
    // multi-select doesn't silently strand the rest.
    const gb = this.gBrowser as unknown as { selectedTabs?: WsTab[]; multiselectedTabs?: WsTab[] };
    const selection = (gb.selectedTabs ?? gb.multiselectedTabs ?? []).filter((x) => !x.closing);
    const moving = selection.length > 1 && selection.includes(t) ? selection : [t];

    for (const m of moving) {
      this.state.setWs(m, target);
    }
    this.reconcile(this.state.current);
    this.state.emit();
  }

  // --- routing ------------------------------------------------------------

  private onLocationChange(tab: WsTab): void {
    if (tab.closing || tab.pinned) return;
    const url = tabUrl(tab);
    if (!/^https?:\/\//i.test(url)) return;
    let host = "";
    try {
      host = new URL(url).hostname;
    } catch {
      return;
    }
    const dest = this.state.matchRoute(host);
    if (!dest || dest === this.state.wsOf(tab)) return;
    // Route the tab to its destination workspace. Only switch the window when
    // the routed tab is the one the user is looking at.
    this.state.setWs(tab, dest);
    const selected = this.gBrowser.selectedTab === tab;
    if (selected) this.switchTo(dest);
    else {
      this.reconcile(this.state.current);
      this.state.emit();
    }
  }

  // --- lifecycle ----------------------------------------------------------

  private onTabOpen = (e: Event) => {
    const tab = (e as TabOpenEvent).target;
    if (!tab) return;
    if (this.state.isRestoring(tab)) return;

    // Cross-window adoption: keep the tab in the destination's current workspace.
    if ((e as TabOpenEvent).detail?.adoptedTab) {
      this.state.setWs(tab, this.state.current);
      if (this.state.wsOf(tab) === this.state.current) this.show(tab);
      this.state.emit();
      return;
    }

    this.state.stamp(tab);
    // Hide if it somehow landed in a non-current workspace.
    if (this.state.wsOf(tab) !== this.state.current) this.hide(tab);
    this.state.emit();
  };

  private onTabClose = (e: Event) => {
    const tab = (e as TabOpenEvent).target;
    for (const [ws, remembered] of this.state.lastSelected) {
      if (remembered === tab) this.state.lastSelected.delete(ws);
    }
    this.state.emit();
  };

  private onTabSelect = () => {
    const tab = this.gBrowser.selectedTab;
    if (!tab || tab.closing) return;
    const ws = this.state.wsOf(tab);
    if (isValidId(ws)) this.state.lastSelected.set(ws, tab);
  };

  private onTabRestored = (e: Event) => {
    const tab = (e as TabOpenEvent).target;
    if (!tab) return;
    if (!this.state.rawWs(tab)) {
      // Tag landed late: stamp now if restore settled, otherwise next tick.
      if (!this.state.isRestoring(tab)) this.state.stamp(tab);
      else {
        this.win.setTimeout(() => {
          if (!tab.closing && !this.state.rawWs(tab)) this.state.stamp(tab);
          this.reconcile(this.state.current);
          this.state.emit();
        }, 0);
      }
    }
    if (tab.pinned) this.show(tab);
    else {
      const ws = this.state.rawWs(tab);
      if (ws && ws !== this.state.current) this.hide(tab);
    }
    this.state.emit();
  };

  private onTabPinned = (e: Event) => {
    const tab = (e as TabOpenEvent).target;
    if (!tab) return;
    if (!this.state.rawWs(tab) && !this.state.isRestoring(tab)) {
      this.state.setWs(tab, this.state.current);
    }
    if (tab.pinned) this.show(tab);
    else if (this.state.wsOf(tab) !== this.state.current) this.hide(tab);
    this.state.emit();
  };

  // Route on navigation commit (webProgress). Lightweight and self-contained.
  private readonly progressListener = {
    onLocationChange: (
      browser: MozBrowser,
      _webProgress: unknown,
      _request: unknown,
      location: MozURI | null,
      _flags: number,
    ) => {
      try {
        if (!location || !/^https?:/i.test(location.spec)) return;
        const tab = this.gBrowser.getTabForBrowser(browser) as WsTab | null;
        if (tab) this.onLocationChange(tab);
      } catch {
        /* navigation noise */
      }
    },
    QueryInterface: (ChromeUtils as unknown as { generateQI?(i: string[]): unknown }).generateQI?.([
      "nsIWebProgressListener",
      "nsISupportsWeakReference",
    ]),
  } as unknown as MozTabsProgressListener;

  // --- init / teardown ----------------------------------------------------

  init(): void {
    // Restore the window's last workspace.
    let restored: WorkspaceId = "1";
    try {
      const v = this.state.ss.getCustomWindowValue(this.win, "pyrefox.workspace");
      if (isValidId(v)) restored = v;
    } catch {
      /* fresh window */
    }
    this.state.current = restored;
    this.stampWindow(restored);

    // Stamp any untagged, non-restoring tabs into the current workspace.
    for (const tab of this.state.tabs()) {
      if (this.state.isRestoring(tab)) continue;
      if (!this.state.rawWs(tab)) this.state.setWs(tab, restored);
    }

    this.reconcile(restored);
    this.state.emit();

    const tc = this.gBrowser.tabContainer;
    const listen = (name: string, fn: EventListener, target: EventTarget | null = tc ?? null) => {
      target?.addEventListener(name, fn);
      this.cleanups.push(() => target?.removeEventListener(name, fn));
    };

    listen("TabOpen", this.onTabOpen as EventListener);
    listen("TabClose", this.onTabClose as EventListener);
    listen("TabSelect", this.onTabSelect as EventListener);
    listen("SSTabRestored", this.onTabRestored as EventListener);
    listen("TabPinned", this.onTabPinned as EventListener);
    listen("TabUnpinned", this.onTabPinned as EventListener);

    try {
      this.gBrowser.addTabsProgressListener(this.progressListener);
      this.cleanups.push(() => {
        try {
          this.gBrowser.removeTabsProgressListener(this.progressListener);
        } catch {
          /* already gone */
        }
      });
    } catch (e) {
      console.warn("[pyrefox] workspaces: route listener unavailable:", e);
    }

    this.cleanups.push(this.state.observePrefs());
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const fn of this.cleanups.splice(0)) {
      try {
        fn();
      } catch (e) {
        console.warn("[pyrefox] workspaces: cleanup failed:", e);
      }
    }
  }

  // --- public API ---------------------------------------------------------

  api(): WorkspacesApi {
    return {
      count: WORKSPACE_IDS.length,
      ids: WORKSPACE_IDS,
      getCurrent: () => this.state.current,
      switchTo: (id) => this.switchTo(id),
      getActiveIds: () => this.state.activeIds(),
      tabCount: (id) => this.state.tabCount(id),
      getName: (id) => this.state.getName(id),
      setName: (id, name) => this.state.setName(id, name),
      describe: (id) => this.state.describe(id),
      getIcon: (id) => this.state.getIcon(id),
      setIcon: (id, key) => this.state.setIcon(id, key),
      iconSvg: () => null, // icon set not ported; the pill shows names/numbers
      getContainer: (id) => this.state.getContainer(id),
      setContainer: (id, userContextId) => this.state.setContainer(id, userContextId),
      describeContainer: (userContextId) => this.state.describeContainer(userContextId),
      matchRoute: (host) => this.state.matchRoute(host),
      openBoundTab: (url, id) => this.openBoundTab(url, id),
      openTempTab: (url) => this.openTempTab(url),
      sendTabTo: (tab, id) => this.sendTabTo(tab, id),
      workspaceOf: (tab) => this.state.wsOf(tab),
      onChange: (listener) => this.state.onChange(listener),
    };
  }
}
