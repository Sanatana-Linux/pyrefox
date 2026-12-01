// Minimal ambient types for the Gecko chrome globals this spike touches.
// mozilla-central ships fuller declarations under tools/@types.

interface PrefObserver {
  observe(): void;
}
interface PrefBranch {
  getBoolPref(name: string, fallback?: boolean): boolean;
  getStringPref(name: string, fallback?: string): string;
  addObserver(domain: string, observer: PrefObserver): void;
  removeObserver(domain: string, observer: PrefObserver): void;
}
interface SearchEngine {
  getSubmission(text: string, type: string | null, purpose: string): { uri?: { spec: string } } | null;
}
interface SearchServiceT {
  init(): Promise<void>;
  readonly defaultEngine: SearchEngine | null;
}
interface SelectionUtilsT {
  getSelectionDetails(win: unknown): { text?: string } | null;
}
interface JSWindowActorParent {
  sendQuery(name: string, data: unknown): Promise<unknown>;
}
interface MozBrowser {
  isRemoteBrowser: boolean;
  documentGlobal?: Window;
  browsingContext?: {
    currentWindowGlobal?: { getActor(name: string): JSWindowActorParent | null } | null;
  } | null;
}
interface TabBrowser {
  selectedBrowser: MozBrowser;
  addTab(url: string, opts: { triggeringPrincipal: unknown }): unknown;
}
interface ContextMenuT {
  isTextSelected: boolean;
  selectedText: string;
}

declare const Services: {
  prefs: PrefBranch;
  scriptSecurityManager: { getSystemPrincipal(): unknown };
};
declare const ChromeUtils: {
  defineESModuleGetters(target: object, modules: Record<string, string>): void;
};
declare const gBrowser: TabBrowser | undefined;
declare const gContextMenu: ContextMenuT | null;

interface Document {
  createXULElement(name: string): HTMLElement;
}
interface Window {
  QuickTabs?: { open(url: string, title: string): unknown };
  QuickTabsSearch?: {
    searchSelection(): Promise<boolean>;
    matches(text: string): Promise<string | null>;
  };
}
