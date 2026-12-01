// Port of the theme's two background modules (aminomancer):
// - JS/userChromeAgentAuthorSheetLoader.sys.mjs (2.6.4): loads *.ag.css,
//   *.au.css and *.us.css from the profile's chrome/ folder as agent, author
//   and user sheets.
// - JS/userChromeDevtoolsSheetLoader.sys.mjs (2.1.5): in the Browser Toolbox
//   process, loads the main profile's userChrome.css (author) and
//   userContent.css (user) into devtools windows.
// Runs once per app from VaporfoxGlue. Built to dist/modules/VaporfoxSheets.sys.mjs.
//
// Changes from the theme:
// - The filename regex was /\.(?:au||ag||us)\.css$/; its empty alternatives
//   also matched names like "foo..css" with no sheet type. Only .au/.ag/.us
//   match here.
// - A missing chrome/ folder is skipped instead of throwing.
// - The domwindowopened observer is only added in a chrome_debugger_profile
//   (the theme checked that per window; same result).
// - Sheets already registered are not registered again.

interface MozFile {
  exists(): boolean;
  isFile(): boolean;
  leafName: string;
  path: string;
  parent: MozFile;
  append(name: string): void;
  directoryEntries: { hasMoreElements(): boolean; getNext(): { QueryInterface<T>(iid: unknown): T } };
}
interface StyleSheetService {
  AGENT_SHEET: number;
  USER_SHEET: number;
  AUTHOR_SHEET: number;
  sheetRegistered(uri: MozURI, type: number): boolean;
  loadAndRegisterSheet(uri: MozURI, type: number): void;
}
const S = Services as unknown as {
  dirsvc: { get(key: string, iid: unknown): MozFile };
  io: {
    newURI(spec: string): MozURI;
    getProtocolHandler(scheme: string): { QueryInterface<T>(iid: unknown): T };
  };
  obs: { addObserver(observer: MozObserver, topic: string): void };
};

const DEBUGGER_PROFILE = "chrome_debugger_profile";
const SHEET_RE = /\.(au|ag|us)\.css$/i;
const DEVTOOLS_RE = /^chrome:(\/\/devtools\/.*.html.*)/i;

const sss = () =>
  Cc["@mozilla.org/content/style-sheet-service;1"].getService<StyleSheetService>(Ci.nsIStyleSheetService);

/** The profile's chrome/ folder; from the Browser Toolbox, the main profile's. */
function profileChromeDir(): MozFile {
  let dir = S.dirsvc.get("UChrm", Ci.nsIFile);
  if (!dir.exists()) {
    let addChrome = false;
    // Vaporfox: the theme read .target, which throws NS_ERROR_FILE_NOT_FOUND
    // when the path does not exist (any new profile has no chrome/).
    while (dir.path.includes(DEBUGGER_PROFILE)) {
      dir = dir.parent;
      addChrome = true;
    }
    if (addChrome) dir.append("chrome");
  }
  return dir;
}

function dirSpec(dir: MozFile): string {
  return S.io
    .getProtocolHandler("file")
    .QueryInterface<{ getURLSpecFromDir(d: MozFile): string }>(Ci.nsIFileProtocolHandler)
    .getURLSpecFromDir(dir);
}

function register(spec: string, type: number): void {
  const svc = sss();
  const uri = S.io.newURI(spec);
  if (!svc.sheetRegistered(uri, type)) svc.loadAndRegisterSheet(uri, type);
}

/** Agent/author/user sheets by filename suffix. */
function loadProfileSheets(): void {
  const dir = profileChromeDir();
  if (!dir.exists()) return;
  const svc = sss();
  const types: Record<string, [number, string]> = {
    au: [svc.AUTHOR_SHEET, "author sheet"],
    ag: [svc.AGENT_SHEET, "agent sheet"],
    us: [svc.USER_SHEET, "user sheet"],
  };
  const base = dirSpec(dir);
  const files = dir.directoryEntries;
  while (files.hasMoreElements()) {
    const file = files.getNext().QueryInterface<MozFile>(Ci.nsIFile);
    const name = file.leafName;
    const m = SHEET_RE.exec(name);
    if (!m || !file.isFile()) continue;
    const [type, label] = types[m[1].toLowerCase()];
    try {
      register(base + name, type);
      console.info(`Loaded ${label}: ${name}`);
    } catch (e) {
      console.error(`Could not load ${name}: ${(e as Error).name}`);
    }
  }
}

/** Browser Toolbox: style devtools windows with the main profile's sheets. */
function watchToolboxWindows(): void {
  if (!S.dirsvc.get("UChrm", Ci.nsIFile).path.includes(DEBUGGER_PROFILE)) return;
  const svc = sss();
  const onLoaded = (e: Event) => {
    const win = ((e as Event & { originalTarget?: EventTarget | null }).originalTarget as Document | null)?.defaultView;
    if (!win || !DEVTOOLS_RE.test(win.location.href)) return;
    try {
      const base = dirSpec(profileChromeDir());
      register(base + "userChrome.css", svc.AUTHOR_SHEET);
      register(base + "userContent.css", svc.USER_SHEET);
    } catch (err) {
      console.error("[vaporfox] toolbox sheets failed:", err);
    }
  };
  let last: unknown = null;
  S.obs.addObserver((subject) => {
    if (subject === last) return;
    last = subject;
    (subject as Window).addEventListener("DOMContentLoaded", onLoaded, { capture: true, once: true });
  }, "domwindowopened");
}

let initialized = false;

export const VaporfoxSheets = {
  init(): void {
    if (initialized) return;
    initialized = true;
    try {
      loadProfileSheets();
    } catch (e) {
      console.error("[vaporfox] profile sheets failed:", e);
    }
    try {
      watchToolboxWindows();
    } catch (e) {
      console.error("[vaporfox] toolbox sheet watcher failed:", e);
    }
  },
};
