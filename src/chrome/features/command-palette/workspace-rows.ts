// Workspace rows: switch, send the active tab, rename, set icon. Port of
// workspacePool() and the workspace commands in aph-browser/aph's
// branding/src/palette/40-items.js (MPL-2.0); see README.md.
//
// The original put these behind drill-down views with their own navigation
// stack. Pyrefox has five workspaces, so every row fits in one flat list and
// the "#" mode filters it. That removes the whole viewStack machinery the
// original needed (push/pop/clear, per-view placeholders, preview callbacks).
import { workspacesApi, type WorkspaceId, type WorkspacesApi } from "../workspaces/api";
import { KIND_ICONS, type PaletteItem } from "./types";

interface SendWindow extends Window {
  gBrowser?: {
    selectedTab?: MozTab | null;
    selectedTabs?: ArrayLike<MozTab>;
    multiselectedTabs?: ArrayLike<MozTab>;
  } | null;
}

// How many tabs a "send" row would move: the pending multiselection when
// there is one, otherwise just the active tab.
function selectionSize(win: Window): number {
  const gBrowser = (win as SendWindow).gBrowser;
  const selection = gBrowser?.selectedTabs ?? gBrowser?.multiselectedTabs;
  return Math.max(1, selection?.length ?? 1);
}

const wsRow = (api: WorkspacesApi, id: WorkspaceId, item: PaletteItem): PaletteItem => ({
  kind: "workspace",
  section: "Workspaces",
  icon: KIND_ICONS.workspace,
  wsId: id,
  ...item,
});

// Switch rows for every workspace, the current one marked and inert.
export function switchRows(win: Window, prompt: PromptFn): PaletteItem[] {
  const api = workspacesApi(win);
  if (!api) return [];
  const current = api.getCurrent();

  const rows = api.ids.map((id) => {
    const count = api.tabCount(id);
    return wsRow(api, id, {
      title: `Switch to ${api.describe(id)}`,
      hint: id === current ? "Current" : `Alt+${id}`,
      sub:
        id === current
          ? "Currently active workspace"
          : `${count} tab${count === 1 ? "" : "s"} \u00B7 Enter switches here`,
      run: () => api.switchTo(id),
    });
  });

  rows.push(
    wsRow(api, current, {
      title: `Rename ${api.describe(current)}\u2026`,
      hint: "Ctrl+Alt+R",
      sub: "Empty clears back to the default name",
      keepOpen: true,
      run: () =>
        prompt({
          title: `Rename ${api.describe(current)}`,
          initial: api.getName(current),
          commit: (value) => api.setName(current, value),
        }),
    }),
  );
  return rows;
}

// "Send Active Tab to ..." rows, one per workspace except the current one.
export function sendRows(win: Window): PaletteItem[] {
  const api = workspacesApi(win);
  const tab = (win as SendWindow).gBrowser?.selectedTab;
  if (!api || !tab) return [];

  const current = api.getCurrent();
  const size = selectionSize(win);
  const what = size > 1 ? `${size} Tabs` : "Active Tab";

  return api.ids
    .filter((id) => id !== current)
    .map((id) =>
      wsRow(api, id, {
        title: `Send ${what} to ${api.describe(id)}`,
        hint: `Ctrl+Alt+${id}`,
        sub: "Moves the selection, whole tab groups stay joined",
        run: () => api.sendTabTo(tab, id),
      }),
    );
}

export interface PromptSpec {
  title: string;
  initial: string;
  commit(value: string): void;
}
export type PromptFn = (spec: PromptSpec) => void;

// The "#" mode pool, and the workspace slice of the unified pool.
export function workspaceRows(win: Window, prompt: PromptFn): PaletteItem[] {
  return [...switchRows(win, prompt), ...sendRows(win)];
}

// Zero-query home: up to four other workspaces that actually hold tabs. A
// workspace with nothing in it is not somewhere you want to be sent blind.
export function activeWorkspaceRows(win: Window): PaletteItem[] {
  const api = workspacesApi(win);
  if (!api) return [];
  const current = api.getCurrent();
  return api
    .getActiveIds()
    .filter((id) => id !== current)
    .slice(0, 4)
    .map((id) =>
      wsRow(api, id, {
        title: api.describe(id),
        hint: `Alt+${id}`,
        sub: "Jump to active workspace",
        run: () => api.switchTo(id),
      }),
    );
}
