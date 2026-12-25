// Bookmark and history rows. Port of aph-browser/aph's
// branding/src/palette/35-places.js (MPL-2.0); see README.md.
//
// The palette doubles as a launcher, so a typed query also matches Places
// bookmarks and history, frecency-ordered like the urlbar. The query runs
// through the classic nsINavHistoryService because it is synchronous:
// PlacesUtils.history is the async fetch API and has no executeQuery, and an
// async hop here would make every keystroke repaint twice.
//
// Private windows hide history but keep bookmarks, matching the urlbar.
//
// Changes from the original: the window.AphPlaces test seam and its three
// shapes of fallback are gone (Pyrefox tests the matcher, not the service),
// the query-option constants are read straight off Ci instead of being probed
// on the options instance, and the result root is closed in a finally block
// rather than two nested try/catch layers.
import { matchItem } from "./fuzzy";
import { openURL } from "./nav";
import { KIND_ICONS, type PaletteItem } from "./types";

const MIN_QUERY = 2;
const BOOKMARK_LIMIT = 20;
const HISTORY_LIMIT = 8;

interface NavHistoryNode {
  uri?: string;
  title?: string;
  icon?: string;
}
interface NavHistoryContainer {
  containerOpen: boolean;
  childCount: number;
  getChild(index: number): NavHistoryNode | null;
}
interface NavHistoryResult {
  root: NavHistoryContainer | null;
}
interface NavHistoryQuery {
  searchTerms: string;
}
interface NavHistoryQueryOptions {
  queryType: number;
  sortingMode: number;
  maxResults: number;
  excludeQueries?: boolean;
}
interface NavHistoryService {
  getNewQuery(): NavHistoryQuery;
  getNewQueryOptions(): NavHistoryQueryOptions;
  executeQuery(query: NavHistoryQuery, options: NavHistoryQueryOptions): NavHistoryResult | null;
}

interface PlacesEntry {
  title: string;
  url: string;
  icon?: string;
}

let service: NavHistoryService | null | undefined;

function historyService(): NavHistoryService | null {
  if (service !== undefined) return service;
  try {
    service = Cc["@mozilla.org/browser/nav-history-service;1"].getService(
      Ci.nsINavHistoryService,
    ) as unknown as NavHistoryService;
  } catch (e) {
    console.warn("[pyrefox] commandPalette: nav-history-service unavailable:", e);
    service = null;
  }
  return service;
}

function query(terms: string, wantBookmarks: boolean, maxResults: number): PlacesEntry[] {
  const svc = historyService();
  if (!svc || !terms) return [];

  const out: PlacesEntry[] = [];
  try {
    const q = svc.getNewQuery();
    const opts = svc.getNewQueryOptions();
    q.searchTerms = terms;

    const Opt = Ci.nsINavHistoryQueryOptions as unknown as Record<string, number>;
    opts.queryType = wantBookmarks ? Opt.QUERY_TYPE_BOOKMARKS! : Opt.QUERY_TYPE_HISTORY!;
    opts.sortingMode = Opt.SORT_BY_FRECENCY_DESCENDING!;
    opts.maxResults = maxResults;
    opts.excludeQueries = true;

    const root = svc.executeQuery(q, opts)?.root;
    if (!root) return out;

    root.containerOpen = true;
    try {
      const n = Math.min(root.childCount || 0, maxResults);
      for (let i = 0; i < n; i++) {
        const node = root.getChild(i);
        const uri = node?.uri;
        // place: URIs are saved queries (smart folders), not destinations.
        if (!uri || /^place:/i.test(uri)) continue;
        out.push({ title: node?.title || uri, url: uri, icon: node?.icon });
      }
    } finally {
      root.containerOpen = false;
    }
  } catch (e) {
    console.warn("[pyrefox] commandPalette: Places query failed:", e);
  }
  return out;
}

interface TabsWindow extends Window {
  gBrowser?: { tabs?: ArrayLike<MozTab> } | null;
}

// URLs already open as tabs: the tab row switches to them, and a second row
// offering to open the same page again only invites accidents.
function openTabUrls(win: Window): Set<string> {
  const urls = new Set<string>();
  const tabs = (win as TabsWindow).gBrowser?.tabs;
  for (const tab of Array.from(tabs ?? [])) {
    const spec = (tab as MozTab & { linkedBrowser?: { currentURI?: MozURI | null } }).linkedBrowser
      ?.currentURI?.spec;
    if (spec) urls.add(spec);
  }
  return urls;
}

function toItem(win: Window, entry: PlacesEntry, bookmark: boolean, q: string): PaletteItem {
  const item: PaletteItem = {
    title: entry.title,
    sub: entry.url,
    hint: bookmark ? "Bookmark" : "History",
    kind: bookmark ? "bookmark" : "history",
    section: bookmark ? "Bookmarks" : "History",
    icon: bookmark ? KIND_ICONS.bookmark : KIND_ICONS.history,
    image: entry.icon,
    run: () => openURL(win, entry.url, false),
    runInTemp: () => openURL(win, entry.url, true),
  };
  // Places decided these rows are relevant (it matches tags and terms the
  // fuzzy matcher never sees), so they stay listed either way; highlighting
  // only happens when the matcher independently agrees.
  const m = q ? matchItem(item, q) : null;
  if (m) item.hl = { t: new Set(m.ti), s: new Set(m.si), h: new Set(m.hi) };
  return item;
}

// Bookmarks first (user-curated), then history. Deduped by URL with the
// bookmark winning, and never repeating a URL that is already an open tab.
export function placesRows(win: Window, raw: string, isPrivate: boolean): PaletteItem[] {
  const terms = (raw || "").trim();
  if (terms.length < MIN_QUERY) return [];

  const bookmarks = query(terms, true, BOOKMARK_LIMIT);
  const history = isPrivate ? [] : query(terms, false, HISTORY_LIMIT);

  const q = terms.toLowerCase();
  const seen = openTabUrls(win);
  const out: PaletteItem[] = [];
  for (const [entries, bookmark] of [
    [bookmarks, true],
    [history, false],
  ] as const) {
    for (const entry of entries) {
      if (seen.has(entry.url)) continue;
      seen.add(entry.url);
      out.push(toItem(win, entry, bookmark, q));
    }
  }
  return out;
}

export { MIN_QUERY as PLACES_MIN_QUERY };
