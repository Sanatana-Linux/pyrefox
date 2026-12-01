// Ambient types for the Gecko chrome globals the Vaporfox pages use.
// Kept minimal; mozilla-central's tools/@types has the full set.

interface MozURI {
  spec: string;
}
interface MozBrowser {
  currentURI?: MozURI | null;
}
interface MozTabGroup extends Element {
  name: string;
  tabs: MozTab[];
}
interface MozTab extends Element {
  label: string;
  image: string;
  hidden: boolean;
  linkedBrowser?: MozBrowser | null;
  group?: MozTabGroup | null;
}
interface TabBrowser {
  tabs: MozTab[];
  selectedTab: MozTab;
  tabContainer?: Element | null;
  removeTab(tab: MozTab): void;
}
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

interface MozStorageRow {
  getResultByName(name: string): unknown;
}
interface MozStorageConnection {
  execute(sql: string): Promise<MozStorageRow[]>;
}
interface PlacesUtilsT {
  promiseDBConnection(): Promise<MozStorageConnection>;
  bookmarks: { remove(guid: string): Promise<void> };
  history: { remove(urls: string | string[]): Promise<boolean> };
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
};
declare const ChromeUtils: {
  defineESModuleGetters(target: object, modules: Record<string, string>): void;
};
declare const IOUtils: {
  remove(path: string, opts?: { ignoreAbsent?: boolean }): Promise<void>;
};
declare const Cc: Record<string, { getService(iface: unknown): { copyString(text: string): void } }>;
declare const Ci: Record<string, unknown>;
