// The workspaces public surface, shared by the workspaces feature and its
// consumers (the command palette, the sidebar pill). Port of the
// window.AphWorkspaces object aph-browser/aph builds in
// branding/src/workspaces/110-chrome-init.js (MPL-2.0); see README.md.
//
// Pyrefox exposes it as window.PyrefoxWorkspaces. Consumers must treat it as
// optional: a window where the feature failed to start still has to work.

// Ids are "1".."5" as strings, because that is what SessionStore custom tab
// values and pref keys store and comparing "2" to 2 silently broke rows in the
// original.
export type WorkspaceId = string;

export const WORKSPACE_COUNT = 5;
export const WORKSPACE_IDS: readonly WorkspaceId[] = Array.from(
  { length: WORKSPACE_COUNT },
  (_, i) => String(i + 1),
);

export function isValidId(value: unknown): value is WorkspaceId {
  return typeof value === "string" && /^[1-9]$/.test(value) && Number(value) <= WORKSPACE_COUNT;
}

export interface ContainerInfo {
  id: number;
  name: string;
  color: string;
  icon: string;
}

export interface WorkspacesApi {
  readonly count: number;
  readonly ids: readonly WorkspaceId[];

  getCurrent(): WorkspaceId;
  switchTo(id: WorkspaceId): void;
  // Ids that currently hold at least one tab.
  getActiveIds(): WorkspaceId[];
  tabCount(id: WorkspaceId): number;

  getName(id: WorkspaceId): string;
  setName(id: WorkspaceId, name: string): void;
  // "Work (2)" when named, "Workspace 2" when not.
  describe(id: WorkspaceId): string;

  getIcon(id: WorkspaceId): string;
  setIcon(id: WorkspaceId, key: string): void;
  // An inline <svg> for an icon key, or null when the key is unknown.
  iconSvg(key: string, size: number): Element | null;

  // userContextId bound to a workspace, 0 when unbound.
  getContainer(id: WorkspaceId): number;
  setContainer(id: WorkspaceId, userContextId: number): void;
  describeContainer(userContextId: number): ContainerInfo | null;

  // Which workspace a hostname routes to, "" when no rule matches.
  matchRoute(host: string): WorkspaceId | "";

  // Open a URL in the bound container of `id` (defaults to the current one).
  openBoundTab(url: string, id?: WorkspaceId): void;
  // Open a URL in a fresh disposable container.
  openTempTab(url: string): void;

  // Move a tab (and any pending multiselection) to another workspace.
  sendTabTo(tab: MozTab, id: WorkspaceId): void;
  workspaceOf(tab: MozTab): WorkspaceId | "";

  // Fired after a switch so the sidebar pill and palette rows can repaint.
  onChange(listener: (id: WorkspaceId) => void): () => void;
}

interface WorkspacesWindow {
  PyrefoxWorkspaces?: WorkspacesApi;
}

export function workspacesApi(win: Window): WorkspacesApi | null {
  return (win as Window & WorkspacesWindow).PyrefoxWorkspaces ?? null;
}

export function setWorkspacesApi(win: Window, api: WorkspacesApi | undefined): void {
  (win as Window & WorkspacesWindow).PyrefoxWorkspaces = api;
}
