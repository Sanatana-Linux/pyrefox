// Ambient types for the Gecko chrome globals the Pyrefox pages use.
// Kept minimal; mozilla-central's tools/@types has the full set.

interface MozURI {
  spec: string;
  host: string;
  schemeIs(scheme: string): boolean;
  QueryInterface(iface: unknown): MozURI;
}
interface MozBrowser {
  currentURI?: MozURI | null;
  loadURI(uri: MozURI, opts: { triggeringPrincipal: unknown }): void;
}
interface MozTabGroup extends Element {
  name: string;
  tabs: MozTab[];
  color?: string;
  collapsed: boolean;
  addTabs(tabs: MozTab[]): void;
  ungroupTabs?(): void;
}
interface MozTab extends Element {
  label: string;
  image: string;
  hidden: boolean;
  pinned: boolean;
  selected: boolean;
  muted: boolean;
  toggleMuteAudio(): void;
  linkedBrowser?: MozBrowser | null;
  group?: MozTabGroup | null;
}
interface TabBrowser {
  tabs: MozTab[];
  selectedTab: MozTab;
  selectedBrowser?: MozBrowser | null;
  addTab(url: string, opts: { triggeringPrincipal: unknown }): MozTab;
  tabContainer?: Element | null;
  setIcon(tab: MozTab, iconURL?: string, originalURL?: string, ...rest: unknown[]): void;
  addTabsProgressListener(listener: MozTabsProgressListener): void;
  removeTabsProgressListener(listener: MozTabsProgressListener): void;
  getTabForBrowser(browser: MozBrowser): MozTab | null;
  removeTab(tab: MozTab): void;
  reloadTab(tab: MozTab): void;
  duplicateTab(tab: MozTab): MozTab;
  pinTab(tab: MozTab): void;
  unpinTab(tab: MozTab): void;
  replaceTabWithWindow(tab: MozTab): void;
  removeAllTabsBut(tab: MozTab): void;
  showTab?(tab: MozTab): void;
  addTrustedTab(url: string): MozTab | null;
  addTabGroup(tabs: MozTab[], opts?: object): MozTabGroup | null;
  TabMetrics: {
    METRIC_SOURCE: { TAB_MENU: unknown };
    userTriggeredContext(source: unknown): unknown;
  };
  tabGroupMenu?: {
    panel?: { state: string } | null;
    openCreateModal(group: MozTabGroup): void;
  } | null;
}

interface SyncedTab {
  title: string;
  url: string;
  icon?: string | null;
}
interface SyncedClient {
  id: string;
  name?: string;
  tabs?: SyncedTab[];
}
interface SyncedTabsT {
  getTabClients(): Promise<SyncedClient[] | null>;
}
interface ClosedTabEntry {
  closedId: number;
  title: string;
  url?: string;
  image?: string | null;
}
interface SessionStoreT {
  getClosedTabData(win: MozChromeWindow): ClosedTabEntry[] | null;
  undoCloseById(id: number, win?: MozChromeWindow): unknown;
}
type MozObserver = (subject: unknown, topic: string, data: string) => void;
interface MozChromeWindow {
  gBrowser: TabBrowser;
  document: Document;
  openTrustedLinkIn(url: string, where: string): void;
  focus(): void;
}
interface Window {
  browsingContext?: {
    topChromeWindow?: MozChromeWindow | null;
    embedderWindowGlobal?: {
      browsingContext?: { window?: MozChromeWindow | null } | null;
    } | null;
  } | null;
}

interface MozTabsProgressListener {
  onLocationChange?(
    browser: MozBrowser,
    webProgress: { isTopLevel?: boolean },
    request: unknown,
    location: MozURI | null,
    flags: number,
  ): void;
}
interface MozStorageRow {
  getResultByName(name: string): unknown;
}
interface MozStorageConnection {
  execute(sql: string): Promise<MozStorageRow[]>;
  executeCached(sql: string, params?: Record<string, unknown>): Promise<MozStorageRow[]>;
}
interface PlacesFaviconsT {
  getFaviconForPage?(pageURI: MozURI, size: number): Promise<{ uri: MozURI; width: number } | null> | null;
  setFaviconForPage(pageURI: MozURI, iconURI: MozURI, dataURI: MozURI, expiration: number, isRichIcon: boolean): Promise<void>;
  expireFaviconsForPage?(pageURI: MozURI): Promise<void>;
}
interface PlacesUtilsT {
  promiseDBConnection(): Promise<MozStorageConnection>;
  bookmarks: { remove(guid: string): Promise<void> };
  history: { remove(urls: string | string[]): Promise<boolean> };
  favicons?: PlacesFaviconsT;
  observers?: {
    addListener(topics: string[], cb: (events: { type: string; url?: string }[]) => void): void;
    removeListener(topics: string[], cb: (events: { type: string; url?: string }[]) => void): void;
  };
}

interface MozDownload {
  id?: number;
  succeeded: boolean;
  canceled: boolean;
  stopped: boolean;
  hasProgress: boolean;
  progress: number;
  currentBytes: number;
  totalBytes: number;
  speed: number;
  error: { message?: string } | null;
  target?: { path?: string } | null;
  source?: { url?: string } | null;
  start(): Promise<void>;
  cancel(): Promise<void>;
  launch?(): Promise<void>;
}
interface DownloadView {
  onDownloadAdded?(d: MozDownload): void;
  onDownloadChanged?(d: MozDownload): void;
  onDownloadRemoved?(d: MozDownload): void;
}
interface DownloadList {
  getAll(): Promise<MozDownload[]>;
  remove(d: MozDownload): Promise<void>;
  addView(v: DownloadView): Promise<void>;
  removeView(v: DownloadView): Promise<void>;
}
interface DownloadsT {
  ALL: number;
  getList(kind: number): Promise<DownloadList>;
}

declare const Services: {
  wm: { getMostRecentWindow(type: string): MozChromeWindow | null };
  obs: {
    addObserver(observer: MozObserver, topic: string): void;
    removeObserver(observer: MozObserver, topic: string): void;
    notifyObservers(subject: unknown, topic: string, data?: string): void;
  };
  appinfo: { invalidateCachesOnRestart(): void };
  startup: { eRestart: number; eAttemptQuit: number; quit(flags: number): void };
  prefs: {
    getBoolPref(name: string, fallback?: boolean): boolean;
    getIntPref(name: string, fallback?: number): number;
    getStringPref(name: string, fallback?: string): string;
    setStringPref(name: string, value: string): void;
    prefHasUserValue(name: string): boolean;
    clearUserPref(name: string): void;
    addObserver(name: string, observer: MozObserver): void;
    removeObserver(name: string, observer: MozObserver): void;
  };
  scriptSecurityManager: { getSystemPrincipal(): unknown };
  io: { newURI(spec: string): MozURI };
  tm: { dispatchToMainThread(fn: () => void): void };
  logins: LoginManagerT;
};
declare const ChromeUtils: {
  defineESModuleGetters(target: object, modules: Record<string, string>): void;
  requestProcInfo(): Promise<{ memory: number; children: { memory: number }[] }>;
  importESModule(url: string): unknown;
};
declare const gBrowser: TabBrowser;
declare const IOUtils: {
  remove(path: string, opts?: { ignoreAbsent?: boolean }): Promise<void>;
  readUTF8(path: string): Promise<string>;
  writeUTF8(path: string, text: string, opts?: { tmpPath?: string }): Promise<number>;
  readJSON(path: string): Promise<unknown>;
  writeJSON(path: string, value: unknown, opts?: { tmpPath?: string }): Promise<void>;
};
declare const PathUtils: {
  join(...parts: string[]): string;
  profileDir: string;
};
interface MozClass {
  getService<T = { copyString(text: string): void }>(iface: unknown): T;
  createInstance<T = unknown>(iface: unknown): T;
}
declare const Cc: Record<string, MozClass>;
declare const Ci: Record<string, unknown>;

/* ------------------------------------------------------------ logins */

interface VanillaLogin {
  guid: string;
  origin: string;
  username: string;
  password: string;
  httpRealm?: string | null;
  formActionOrigin?: string | null;
  usernameField?: string;
  passwordField?: string;
  timeCreated?: number;
  timeLastUsed?: number;
  timePasswordChanged?: number;
  timesUsed?: number;
}
interface MozLoginInfo {
  guid: string;
  init(
    origin: string,
    formActionOrigin: string | null,
    httpRealm: string | null,
    username: string,
    password: string,
    usernameField: string,
    passwordField: string,
  ): void;
}
interface LoginManagerT {
  getAllLogins(): Promise<MozLoginInfo[]>;
  removeLoginAsync(login: MozLoginInfo): Promise<void>;
  modifyLoginAsync(old: MozLoginInfo, updated: MozLoginInfo): Promise<void>;
  addLoginAsync(login: MozLoginInfo): Promise<MozLoginInfo>;
  addLogins(logins: MozLoginInfo[]): Promise<unknown>;
}
interface LoginHelperT {
  requestReauth(
    browser: unknown,
    expiration: number,
    message: string,
    caption: string,
    prefName: string,
  ): Promise<{ isAuthorized: boolean }>;
  loginToVanillaObject(login: MozLoginInfo): VanillaLogin;
  vanillaObjectToLogin(obj: Partial<VanillaLogin>): MozLoginInfo;
}
interface LoginExportT {
  exportAsCSV(path: string, logins: MozLoginInfo[]): Promise<void>;
}
interface LoginCSVImportT {
  importFromCSV(path: string): Promise<unknown>;
}
interface LoginBreachesT {
  getPotentialBreachesByLoginGUID(logins: MozLoginInfo[]): Promise<Map<string, unknown>>;
  getPotentiallyVulnerablePasswordsByLoginGUID(logins: MozLoginInfo[]): Promise<Map<string, unknown>>;
}
interface MozFilePicker {
  init(browsingContext: unknown, title: string, mode: number): void;
  defaultString: string;
  appendFilter(label: string, filter: string): void;
  open(callback: (result: number) => void): void;
  file: { path: string };
}
