// URL / search fallback: the palette doubles as an omnibox. Port of
// aph-browser/aph's branding/src/palette/20-nav.js (MPL-2.0); see README.md.
//
// Changes from the original: the "is this a URL?" rules are one ordered list
// of named patterns instead of six anonymous early returns, and the search
// engine is read through Services.search with no hardcoded provider fallback
// for display (the URL fallback stays, so Enter never dead-ends).
import { workspacesApi, type WorkspacesApi, type WorkspaceId } from "../workspaces/api";
import { KIND_ICONS, type PaletteItem } from "./types";

// Anything containing whitespace is a search, never a URL.
const URL_PATTERNS: readonly RegExp[] = [
  // Explicit scheme.
  /^https?:\/\//i,
  // Loopback, with optional port and path.
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?(\/.*)?$/i,
  // Dotted hostname whose final label contains a letter, so "github.com" and
  // "file.txt" are hosts but "v1.2.3" and "1.2" are versions and fall through
  // to search.
  /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*(\.[a-zA-Z0-9-]*[a-zA-Z][a-zA-Z0-9-]*)(:\d+)?(\/.*)?$/,
  // IPv4, with optional port and path.
  /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/,
  // Bare host with an explicit port or path, e.g. "mybox:8080/status".
  /^[a-zA-Z0-9-]+(:\d+)(\/.*)?$/,
];

// Hosts that rarely serve TLS: plain http avoids a certificate interstitial.
const PLAINTEXT_HOST = /^(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i;

export function isLikelyURL(str: string): boolean {
  const s = (str || "").trim();
  if (!s || /\s/.test(s)) return false;
  return URL_PATTERNS.some((re) => re.test(s));
}

export function normalizeURL(str: string): string {
  const s = (str || "").trim();
  if (/^https?:\/\//i.test(s)) return s;
  return PLAINTEXT_HOST.test(s) ? `http://${s}` : `https://${s}`;
}

interface SearchSubmission {
  uri?: { spec?: string } | null;
}
interface SearchEngine {
  name?: string;
  getSubmission(query: string, responseType?: string | null): SearchSubmission | null;
}
interface SearchService {
  defaultEngine?: SearchEngine | null;
  defaultPrivateEngine?: SearchEngine | null;
  visibleEngines?: SearchEngine[];
}

function isPrivate(win: Window): boolean {
  try {
    const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
      "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
    ) as { PrivateBrowsingUtils: { isWindowPrivate(w: Window): boolean } };
    return PrivateBrowsingUtils.isWindowPrivate(win);
  } catch {
    return false;
  }
}

// Firefox's configured default, and its private default in private windows.
function defaultEngine(win: Window): SearchEngine | null {
  try {
    const search = (Services as unknown as { search?: SearchService }).search;
    if (!search) return null;
    const engine =
      (isPrivate(win) ? search.defaultPrivateEngine : null) ?? search.defaultEngine ?? null;
    return engine && typeof engine.getSubmission === "function" ? engine : null;
  } catch {
    return null;
  }
}

export function searchEngineName(win: Window): string {
  return defaultEngine(win)?.name || "your search engine";
}

// Engine-specific submission URL. Returns null when the engine has no
// submission for this query; the caller then skips that engine instead of
// dead-ending on a hardcoded provider.
export function searchURLFor(engine: SearchEngine, query: string): string | null {
  try {
    const spec = engine.getSubmission(query)?.uri?.spec;
    return spec || null;
  } catch {
    return null;
  }
}

// Visible engines, default first (private default in private windows). Used to
// offer one search row per selectable engine.
export function orderedEngines(win: Window): SearchEngine[] {
  const service = (Services as unknown as { search?: SearchService }).search;
  if (!service) return [];
  const def = defaultEngine(win);
  const out: SearchEngine[] = [];
  const seen = new Set<SearchEngine>();
  const add = (engine: SearchEngine | null | undefined) => {
    if (!engine || typeof engine.getSubmission !== "function" || seen.has(engine)) return;
    seen.add(engine);
    out.push(engine);
  };
  add(def);
  try {
    const visible = service.visibleEngines;
    if (Array.isArray(visible)) for (const engine of visible) add(engine);
  } catch {
    /* ignore */
  }
  return out;
}

function host(url: string): string {
  try {
    return (new URL(url).hostname || "").toLowerCase().replace(/\.$/, "");
  } catch {
    return "";
  }
}

// The workspace a URL would route to, "" when no rule matches. Temp tabs
// ignore routing on purpose: Alt+Enter is an explicit disposable choice.
function routedWorkspace(api: WorkspacesApi | null, url: string): WorkspaceId | "" {
  try {
    return api?.matchRoute(host(url)) || "";
  } catch {
    return "";
  }
}

interface NavWindow extends Window {
  openTrustedLinkIn?(url: string, where: string): void;
  gBrowser?: {
    addTrustedTab?(url: string): MozTab;
    selectedTab?: MozTab;
  } | null;
}

// Container-aware launch: the current workspace's bound container wins, temp
// forces a disposable one. A URL that matches a domain route opens straight in
// the routed workspace so the router does not close and reopen it a moment
// later. Falls back to a plain trusted tab when workspaces are absent.
export function openURL(win: Window, url: string, temp: boolean): void {
  const api = workspacesApi(win);
  try {
    if (temp && api) {
      api.openTempTab(url);
      return;
    }
    if (!temp && api) {
      const dest = routedWorkspace(api, url);
      if (dest && dest !== api.getCurrent()) api.switchTo(dest);
      api.openBoundTab(url, dest || undefined);
      return;
    }
  } catch (e) {
    console.warn("[pyrefox] commandPalette: workspace-aware open failed:", e);
  }
  const gBrowser = (win as NavWindow).gBrowser;
  const tab = gBrowser?.addTrustedTab?.(url);
  if (tab && gBrowser) gBrowser.selectedTab = tab;
}

// Ctrl+L mode: navigate the current tab instead of opening a new one. A URL
// that routes elsewhere still opens as a new tab in its destination, because
// navigating in place would strand it in the wrong workspace.
export function navigateCurrentTab(win: Window, url: string): void {
  const api = workspacesApi(win);
  const dest = routedWorkspace(api, url);
  if (dest && api && dest !== api.getCurrent()) {
    openURL(win, url, false);
    return;
  }
  const open = (win as NavWindow).openTrustedLinkIn;
  if (typeof open === "function") {
    open.call(win, url, "current");
    return;
  }
  openURL(win, url, false);
}

// "opens in Work" note for the fallback row's sub, when the current workspace
// is bound to a container.
function boundContainerNote(win: Window): string {
  try {
    const api = workspacesApi(win);
    if (!api) return "";
    const name = api.describeContainer(api.getContainer(api.getCurrent()))?.name;
    return name ? ` \u00B7 opens in ${name}` : "";
  } catch {
    return "";
  }
}

// Display-only URL cleanup for row subs: "host \u203A clean path". Drops the
// scheme, www., query junk and trailing slash. Presentation only: navigation,
// the clipboard and the matcher all keep the raw URL.
export function displayURL(url: string): string {
  const raw = String(url || "").trim();
  if (!raw) return "";
  const truncate = (s: string) => (s.length > 72 ? `${s.slice(0, 72)}\u2026` : s);
  if (!/^https?:\/\//i.test(raw)) return truncate(raw);

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return truncate(raw);
  }
  const hostname = (parsed.hostname || "").toLowerCase().replace(/^www\./, "");
  if (!hostname) return truncate(raw);

  let path = parsed.pathname === "/" ? "" : parsed.pathname;
  if (path.endsWith("/")) path = path.slice(0, -1);
  if (path.startsWith("/")) path = path.slice(1);
  try {
    path = decodeURIComponent(path);
  } catch {
    /* keep the encoded form */
  }
  const suffix = (parsed.search.length > 1 ? " \u2026" : "") + (parsed.hash.length > 1 ? " #" : "");
  return truncate(hostname + (path ? ` \u203A ${path}` : "") + suffix);
}

// Always present for non-empty input, so Enter never dead-ends: a "Go to" row
// for URL-like input (sorted first), otherwise one "Search <engine>" row per
// visible search engine (default first), so the user can pick an engine with
// the arrow keys instead of being locked to one.
export function navFallback(win: Window, raw: string, inPlace: boolean): PaletteItem[] {
  const q = (raw || "").trim();
  if (!q) return [];

  const note = `${boundContainerNote(win)} \u00B7 Alt+Enter opens temp`;
  const go = (url: string): Pick<PaletteItem, "run" | "runInTemp"> => ({
    run: () => (inPlace ? navigateCurrentTab(win, url) : openURL(win, url, false)),
    runInTemp: () => openURL(win, url, true),
  });

  if (isLikelyURL(q)) {
    const url = normalizeURL(q);
    const dest = routedWorkspace(workspacesApi(win), url);
    return [
      {
        title: `Go to ${url}`,
        sub: `${url}${dest ? ` \u00B7 auto-routes to workspace ${dest}` : note}`,
        hint: "Enter",
        kind: "go",
        section: "Go",
        icon: KIND_ICONS.go,
        ...go(url),
      },
    ];
  }

  const shown = q.length > 60 ? `${q.slice(0, 60)}\u2026` : q;
  const def = defaultEngine(win);
  const rows: PaletteItem[] = [];
  const seen = new Set<string>();
  for (const engine of orderedEngines(win)) {
    const url = searchURLFor(engine, q);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    rows.push({
      title: `Search ${engine.name || "search engine"} for: \u201C${shown}\u201D`,
      sub: `${url}${note}`,
      hint: engine === def ? "Default" : "",
      kind: "search",
      section: "Search",
      icon: KIND_ICONS.search,
      ...go(url),
    });
  }
  return rows;
}
