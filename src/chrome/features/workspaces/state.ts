// Workspace state: ids, per-tab tags, names/icons, container bindings, and
// domain routes. Port of the storage pieces from aph-browser/aph's
// branding/src/workspaces/ (MPL-2.0); see README.md.
//
// The original spread this across 10-container-bindings.js, 20-domain-routes.js,
// 30-names-tags.js and 31-ws-icons.js as global functions sharing module-scope
// variables. Here it is one explicit state object per window so there is no
// hidden coupling and cleanup is just "drop the reference".
import { isValidId, WORKSPACE_IDS, type WorkspaceId } from "./api";

export const TAG_KEY = "pyrefox.workspace";
const NAMES_PREF = "pyrefox.workspaces.names";
const ICONS_PREF = "pyrefox.workspaces.icons";
const BINDINGS_PREF = "pyrefox.workspaces.containers";
const ROUTES_PREF = "pyrefox.workspaces.routes";
const NAME_MAX = 40;

export interface ContainerInfo {
  id: number;
  name: string;
  color: string;
  icon: string;
}

// MozTab already declares hidden/pinned/linkedBrowser/group/selected/label.
// These are the extras workspaces need.
export interface WsTab extends MozTab {
  closing?: boolean;
  userContextId?: number;
}

export interface WsGBrowser {
  tabs: WsTab[];
  selectedTab: WsTab | null;
  showTab?(tab: WsTab): void;
  hideTab?(tab: WsTab): void;
  addTrustedTab(url: string, opts?: { userContextId?: number; index?: number }): WsTab;
  addTab(url: string, opts?: { userContextId?: number; index?: number }): WsTab;
  selectedTabs?: WsTab[];
  multiselectedTabs?: WsTab[];
  moveTabTo?(tab: WsTab, index: number | { tabIndex: number; forceUngrouped?: boolean }): void;
  ungroupTab?(tab: WsTab): void;
  tabContainer?: Element | null;
  getTabForBrowser(browser: MozBrowser): WsTab | null;
  addTabsProgressListener(listener: MozTabsProgressListener): void;
  removeTabsProgressListener(listener: MozTabsProgressListener): void;
}

interface WsWindow extends Window {
  gBrowser?: WsGBrowser;
  SessionStore?: {
    getCustomTabValue(tab: MozTab, key: string): string;
    setCustomTabValue(tab: MozTab, key: string, value: string): void;
    getCustomWindowValue(win: Window, key: string): string;
    setCustomWindowValue(win: Window, key: string, value: string): void;
  };
}

type Listener = (id: WorkspaceId) => void;

function readJSONPref(pref: string): Record<string, unknown> {
  try {
    const raw = Services.prefs.getStringPref(pref, "");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch (e) {
    console.warn("[pyrefox] workspaces: bad pref", pref, e);
  }
  return {};
}

function writeJSONPref(pref: string, value: Record<string, unknown>): void {
  try {
    (Services.prefs as unknown as { setStringPref(n: string, v: string): void }).setStringPref(
      pref,
      JSON.stringify(value),
    );
  } catch (e) {
    console.warn("[pyrefox] workspaces: failed to write pref", pref, e);
  }
}

export class WorkspaceState {
  readonly win: WsWindow;
  current: WorkspaceId = "1";
  // Last selected tab per workspace, so a switch returns where you were.
  readonly lastSelected = new Map<WorkspaceId, WsTab>();
  private readonly listeners = new Set<Listener>();

  private names: Record<string, string> = {};
  private icons: Record<string, string> = {};
  private bindings: Record<string, number> = {};
  private routes: Record<string, string> = {};

  constructor(win: Window) {
    this.win = win as WsWindow;
    this.reloadNames();
    this.reloadIcons();
    this.reloadBindings();
    this.reloadRoutes();
  }

  get gBrowser(): WsGBrowser {
    const gb = this.win.gBrowser;
    if (!gb) throw new Error("[pyrefox] workspaces: gBrowser unavailable");
    return gb;
  }

  get ss(): NonNullable<WsWindow["SessionStore"]> {
    const ss = this.win.SessionStore;
    if (!ss) throw new Error("[pyrefox] workspaces: SessionStore unavailable");
    return ss;
  }

  // --- events -------------------------------------------------------------

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(): void {
    for (const fn of this.listeners) {
      try {
        fn(this.current);
      } catch (e) {
        console.error("[pyrefox] workspaces: listener failed:", e);
      }
    }
  }

  // --- tab tags -----------------------------------------------------------

  rawWs(tab: MozTab): WorkspaceId | null {
    try {
      const v = this.ss.getCustomTabValue(tab, TAG_KEY);
      return isValidId(v) ? v : null;
    } catch {
      return null;
    }
  }

  wsOf(tab: MozTab): WorkspaceId {
    return this.rawWs(tab) ?? "1";
  }

  setWs(tab: MozTab, id: WorkspaceId): void {
    if (!isValidId(id)) return;
    try {
      this.ss.setCustomTabValue(tab, TAG_KEY, id);
    } catch (e) {
      console.warn("[pyrefox] workspaces: failed to tag tab:", e);
    }
  }

  isRestoring(tab: WsTab): boolean {
    try {
      const ss = this.ss as unknown as { isTabRestoring?(t: MozTab): boolean };
      return !!ss.isTabRestoring?.(tab);
    } catch {
      return false;
    }
  }

  stamp(tab: WsTab): boolean {
    if (!tab || this.rawWs(tab)) return false;
    if (this.isRestoring(tab)) return false;
    // Inherit a grouped sibling's workspace so a tab dragged into a group
    // doesn't split the group across workspaces.
    let ws: WorkspaceId = isValidId(this.current) ? this.current : "1";
    const group = tab.group;
    if (group) {
      for (const sibling of Array.from((group as unknown as { tabs?: WsTab[] }).tabs ?? [])) {
        if (sibling === tab || sibling.closing) continue;
        const sw = this.rawWs(sibling);
        if (sw) {
          ws = sw;
          break;
        }
      }
    }
    this.setWs(tab, ws);
    return true;
  }

  tabs(): WsTab[] {
    try {
      return Array.from(this.gBrowser.tabs ?? []).filter((t) => !t.closing);
    } catch {
      return [];
    }
  }

  tabCount(id: WorkspaceId): number {
    let n = 0;
    for (const tab of this.tabs()) {
      if (!tab.pinned && this.wsOf(tab) === id) n++;
    }
    return n;
  }

  activeIds(): WorkspaceId[] {
    const seen = new Set<WorkspaceId>();
    for (const tab of this.tabs()) {
      if (tab.pinned || this.isRestoring(tab)) continue;
      const ws = this.rawWs(tab);
      if (ws) seen.add(ws);
    }
    if (isValidId(this.current)) seen.add(this.current);
    return WORKSPACE_IDS.filter((id) => seen.has(id));
  }

  // --- names --------------------------------------------------------------

  reloadNames(): void {
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(readJSONPref(NAMES_PREF))) {
      if (isValidId(k) && typeof v === "string" && v.trim()) {
        next[k] = v.trim().slice(0, NAME_MAX);
      }
    }
    this.names = next;
  }

  getName(id: WorkspaceId): string {
    return this.names[id] ?? "";
  }

  setName(id: WorkspaceId, name: string): void {
    if (!isValidId(id)) return;
    const trimmed = name.trim().slice(0, NAME_MAX);
    if (trimmed) this.names[id] = trimmed;
    else delete this.names[id];
    writeJSONPref(NAMES_PREF, { ...this.names });
    this.emit();
  }

  describe(id: WorkspaceId): string {
    const name = this.getName(id);
    return name ? `${name} (${id})` : `Workspace ${id}`;
  }

  // --- icons --------------------------------------------------------------

  reloadIcons(): void {
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(readJSONPref(ICONS_PREF))) {
      if (isValidId(k) && typeof v === "string" && v.trim()) next[k] = v.trim();
    }
    this.icons = next;
  }

  getIcon(id: WorkspaceId): string {
    return this.icons[id] ?? "";
  }

  setIcon(id: WorkspaceId, key: string): void {
    if (!isValidId(id)) return;
    const k = key.trim();
    if (k) this.icons[id] = k;
    else delete this.icons[id];
    writeJSONPref(ICONS_PREF, { ...this.icons });
    this.emit();
  }

  // --- container bindings -------------------------------------------------

  reloadBindings(): void {
    const next: Record<string, number> = {};
    for (const [k, v] of Object.entries(readJSONPref(BINDINGS_PREF))) {
      const n = Number(v);
      if (isValidId(k) && Number.isInteger(n) && n > 0) next[k] = n;
    }
    this.bindings = next;
  }

  getContainer(id: WorkspaceId): number {
    const n = this.bindings[id] ?? 0;
    if (!n) return 0;
    // Prune bindings whose container no longer exists.
    if (!this.describeContainer(n)) {
      delete this.bindings[id];
      writeJSONPref(BINDINGS_PREF, { ...this.bindings });
      return 0;
    }
    return n;
  }

  setContainer(id: WorkspaceId, userContextId: number): void {
    if (!isValidId(id)) return;
    const n = Math.trunc(userContextId);
    if (n > 0) this.bindings[id] = n;
    else delete this.bindings[id];
    writeJSONPref(BINDINGS_PREF, { ...this.bindings });
    this.emit();
  }

  private identityService(): {
    getPublicIdentityFromId(id: number): { name?: string; color?: string; icon?: string; l10nId?: string } | null;
    getPublicIdentities(): Array<{ userContextId: number }>;
    getUserContextLabel?(id: number): string;
  } | null {
    try {
      return (globalThis as unknown as { ContextualIdentityService?: unknown }).ContextualIdentityService as
        | {
            getPublicIdentityFromId(id: number): { name?: string; color?: string; icon?: string; l10nId?: string } | null;
            getPublicIdentities(): Array<{ userContextId: number }>;
            getUserContextLabel?(id: number): string;
          }
        | null;
    } catch {
      return null;
    }
  }

  describeContainer(userContextId: number): ContainerInfo | null {
    const n = Math.trunc(userContextId);
    if (n <= 0) return null;
    try {
      const service = this.identityService();
      const ident = service?.getPublicIdentityFromId(n);
      if (!ident) return null;
      let name = ident.name || "";
      if (!name && typeof service?.getUserContextLabel === "function") {
        name = service.getUserContextLabel(n) || "";
      }
      if (!name) {
        const fallback: Record<string, string> = {
          "user-context-personal": "Personal",
          "user-context-work": "Work",
          "user-context-banking": "Banking",
          "user-context-shopping": "Shopping",
        };
        name = fallback[ident.l10nId ?? ""] ?? `Container ${n}`;
      }
      return { id: n, name, color: ident.color || "", icon: ident.icon || "" };
    } catch {
      return null;
    }
  }

  listContainers(): ContainerInfo[] {
    try {
      const service = this.identityService();
      const out: ContainerInfo[] = [];
      for (const ident of service?.getPublicIdentities() ?? []) {
        const info = this.describeContainer(Number(ident.userContextId));
        if (info) out.push(info);
      }
      return out;
    } catch {
      return [];
    }
  }

  // --- domain routes ------------------------------------------------------

  reloadRoutes(): void {
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(readJSONPref(ROUTES_PREF))) {
      const host = this.normalizeHost(k);
      if (host && isValidId(v)) next[host] = v;
    }
    this.routes = next;
  }

  normalizeHost(host: string): string {
    return String(host || "").toLowerCase().replace(/\.$/, "").trim();
  }

  matchRoute(host: string): WorkspaceId | "" {
    let h = this.normalizeHost(host);
    if (!h) return "";
    for (;;) {
      const v = this.routes[h];
      if (isValidId(v)) return v;
      const dot = h.indexOf(".");
      if (dot === -1) return "";
      h = h.slice(dot + 1);
    }
  }

  setRoute(host: string, id: WorkspaceId): void {
    const h = this.normalizeHost(host);
    if (!h || !isValidId(id)) return;
    this.routes[h] = id;
    writeJSONPref(ROUTES_PREF, { ...this.routes });
  }

  deleteRoute(host: string): void {
    const h = this.normalizeHost(host);
    if (!h || !(h in this.routes)) return;
    delete this.routes[h];
    writeJSONPref(ROUTES_PREF, { ...this.routes });
  }

  // --- pref observers (cross-window sync) ---------------------------------

  observePrefs(): () => void {
    const observers: Array<{ pref: string; obs: { observe(): void } }> = [];
    const watch = (pref: string, fn: () => void) => {
      const obs = {
        observe() {
          try {
            fn();
          } catch (e) {
            console.warn("[pyrefox] workspaces: pref observer failed:", pref, e);
          }
        },
      };
      try {
        Services.prefs.addObserver(pref, obs as unknown as MozObserver);
        observers.push({ pref, obs });
      } catch (e) {
        console.warn("[pyrefox] workspaces: failed to observe pref:", pref, e);
      }
    };

    watch(NAMES_PREF, () => {
      this.reloadNames();
      this.emit();
    });
    watch(ICONS_PREF, () => {
      this.reloadIcons();
      this.emit();
    });
    watch(BINDINGS_PREF, () => {
      this.reloadBindings();
      this.emit();
    });
    watch(ROUTES_PREF, () => {
      this.reloadRoutes();
    });

    return () => {
      for (const { pref, obs } of observers) {
        try {
          Services.prefs.removeObserver(pref, obs as unknown as MozObserver);
        } catch {
          /* window is going away */
        }
      }
    };
  }
}

export type { WsWindow };
