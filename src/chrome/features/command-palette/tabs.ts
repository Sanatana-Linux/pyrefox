// Open-tab rows. Port of openTabs() in aph-browser/aph's
// branding/src/palette/40-items.js (MPL-2.0); see README.md.
//
// Most-recently-used first, because DOM order buries the tab used thirty
// seconds ago, and the active tab is left out: there is no reason to offer to
// switch to where you already are.
import { workspacesApi } from "../workspaces/api";
import { KIND_ICONS, type PaletteItem } from "./types";

// MozTab (src/types/gecko.d.ts) already declares label, image, hidden, pinned,
// muted, group and linkedBrowser. These are the extras the palette reads.
interface PaletteTab extends MozTab {
  closing?: boolean;
  soundPlaying?: boolean;
  audible?: boolean;
  lastAccessed?: number;
  userContextId?: number;
}

interface TabsWindow extends Window {
  gBrowser?: {
    tabs?: ArrayLike<PaletteTab>;
    selectedTab?: PaletteTab | null;
    showTab?(tab: PaletteTab): void;
  } | null;
}

const urlOf = (tab: PaletteTab): string => tab.linkedBrowser?.currentURI?.spec ?? "";

const isMuted = (tab: PaletteTab): boolean => !!tab.muted;

// Right-aligned badge: workspace, container, pinned, audio. The URL goes on
// the sub line, so titles stay scannable without a "Go to Tab:" prefix.
function badgeFor(win: Window, tab: PaletteTab, wsId: string): string {
  const api = workspacesApi(win);
  const parts: string[] = [];

  if (api && wsId) parts.push(api.getName(wsId) || `WS ${wsId}`);
  else if (tab.hidden) parts.push("hidden");

  const container = tab.userContextId ? api?.describeContainer(tab.userContextId) : null;
  if (container?.name) parts.push(container.name);

  if (tab.pinned) parts.push("pinned");
  if (isMuted(tab)) parts.push("muted");
  else if (tab.soundPlaying || tab.audible) parts.push("playing");

  return parts.join(" \u00B7 ");
}

// Switching must go through the workspaces API: a tab from another workspace
// has to pull the window there, because selecting it directly would strand a
// foreign tab in the current workspace and desync the visibility pass.
function switchTo(win: Window, tab: PaletteTab): void {
  const api = workspacesApi(win);
  try {
    const target = api?.workspaceOf(tab);
    if (api && target && target !== api.getCurrent()) api.switchTo(target);
  } catch (e) {
    console.warn("[pyrefox] commandPalette: workspace switch failed:", e);
  }
  // A tab inside a collapsed group stays hidden even once selected.
  if (tab.group?.collapsed) tab.group.collapsed = false;
  const gBrowser = (win as TabsWindow).gBrowser;
  if (tab.hidden) gBrowser?.showTab?.(tab);
  if (gBrowser) gBrowser.selectedTab = tab;
}

export function openTabRows(win: Window): PaletteItem[] {
  const gBrowser = (win as TabsWindow).gBrowser;
  const selected = gBrowser?.selectedTab ?? null;
  const tabs = Array.from(gBrowser?.tabs ?? [])
    .filter((t) => !t.closing && t !== selected)
    .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));

  const api = workspacesApi(win);
  return tabs.map((tab) => {
    const wsId = api ? api.workspaceOf(tab) : "";
    return {
      title: tab.label || "Untitled",
      sub: urlOf(tab),
      hint: badgeFor(win, tab, wsId),
      kind: "tab",
      section: "Tabs",
      icon: KIND_ICONS.tab,
      image: tab.image || tab.getAttribute("image") || undefined,
      wsId: wsId || undefined,
      tabRef: tab,
      run: () => switchTo(win, tab),
    } satisfies PaletteItem;
  });
}

// Ctrl+W on a tab row: closes that tab and leaves the palette open.
export function closeRowTab(win: Window, item: PaletteItem): boolean {
  const tab = item.tabRef as PaletteTab | undefined;
  if (!tab || tab.closing) return false;
  const gBrowser = (win as TabsWindow).gBrowser as unknown as {
    removeTab?(t: MozTab, opts?: object): void;
  } | null;
  if (typeof gBrowser?.removeTab !== "function") return false;
  gBrowser.removeTab(tab, { animate: false });
  return true;
}
