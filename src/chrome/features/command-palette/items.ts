// Row aggregation: which rows exist for a given query and mode. Port of
// allItems() in aph-browser/aph's branding/src/palette/40-items.js (MPL-2.0);
// see README.md.
//
// Commands and tab rows are rebuilt once per open and cached, so typing costs
// scoring only. The cache is dropped when the palette opens or closes, and
// whenever a row mutates browser state (closing a tab, pinning, muting).
import { commandRows } from "./commands";
import { frecencyBoost } from "./frecency";
import { helpRows, parseMode } from "./modes";
import { isLikelyURL, navFallback } from "./nav";
import { placesRows } from "./places";
import { scoreAndGroup, unhighlighted } from "./ranker";
import { openTabRows } from "./tabs";
import { activeWorkspaceRows, workspaceRows, type PromptFn } from "./workspace-rows";
import type { PaletteItem } from "./types";

export interface ItemContext {
  win: Window;
  isPrivate: boolean;
  // Rename prompt, used by the workspace rename row.
  prompt: PromptFn;
  // Help rows insert their prefix into the input.
  setQuery(value: string): void;
  // Ctrl+L mode: the fallback row navigates the current tab in place.
  isEditingCurrentTab(): boolean;
  // Called when deferred Places results arrive, so the list can repaint.
  onUpdate?: () => void;
}

// Zero-query home: a few recent tabs, the commands used most, and the
// workspaces that hold tabs. Enough to act on, short enough to read.
const HOME_TABS = 4;
const HOME_COMMANDS = 4;
// Mode homes list more, because the mode already narrowed the pool.
const MODE_HOME_CAP = 30;
// The unified pool is a summary: five rows per section, sixteen in total.
const ALL_TOTAL_CAP = 16;
const ALL_SECTION_CAPS = { Tabs: 5, Commands: 5, Workspaces: 5 } as const;
// Places rows join after the fuzzy matches rather than flooding them.
const ALL_PLACES_PER_KIND = 3;
const ALL_WITH_PLACES_CAP = 20;
// Longer and multi-word queries are specific enough that a scattered
// subsequence hit is noise, not intent.
const STRICT_QUERY_LENGTH = 4;

export interface ItemSource {
  rowsFor(filter: string): PaletteItem[];
  invalidate(): void;
}

export function createItemSource(ctx: ItemContext): ItemSource {
  let commands: PaletteItem[] | null = null;
  let tabs: PaletteItem[] | null = null;

  const commandPool = (): PaletteItem[] => (commands ??= commandRows(ctx.win));
  const tabPool = (): PaletteItem[] => (tabs ??= openTabRows(ctx.win));
  const workspacePool = (): PaletteItem[] => workspaceRows(ctx.win, ctx.prompt);

  // The commands the user actually reaches for, so the home view learns.
  const topCommands = (): PaletteItem[] =>
    [...commandPool()]
      .map((item, i) => ({ item, i, boost: frecencyBoost(item) }))
      .sort((a, b) => b.boost - a.boost || a.i - b.i)
      .slice(0, HOME_COMMANDS)
      .map((s) => s.item);

  const home = (): PaletteItem[] =>
    unhighlighted([
      ...tabPool().slice(0, HOME_TABS),
      ...topCommands(),
      ...activeWorkspaceRows(ctx.win),
    ]);

  // Places queries hit SQLite synchronously, so they are deferred while typing:
  // the first paint shows non-Places rows, and a short debounce fills in
  // bookmarks/history once the query settles. Repeated queries are cached.
  const PLACES_DEBOUNCE_MS = 120;
  const PLACES_CACHE_MAX = 64;
  const placesCache = new Map<string, PaletteItem[]>();
  let placesTimer: number | null = null;

  function rememberPlaces(key: string, rows: PaletteItem[]): void {
    if (placesCache.size >= PLACES_CACHE_MAX) {
      const first = placesCache.keys().next().value;
      if (first !== undefined) placesCache.delete(first);
    }
    placesCache.set(key, rows);
  }

  function schedulePlaces(raw: string): void {
    if (placesTimer !== null) ctx.win.clearTimeout(placesTimer);
    placesTimer = ctx.win.setTimeout(() => {
      placesTimer = null;
      const rows = placesRows(ctx.win, raw, ctx.isPrivate);
      rememberPlaces(raw, rows);
      ctx.onUpdate?.();
    }, PLACES_DEBOUNCE_MS);
  }

  const placesDeferred = (raw: string): PaletteItem[] => {
    const cached = placesCache.get(raw);
    if (cached) return cached;
    schedulePlaces(raw);
    return [];
  };

  const placesSync = (raw: string): PaletteItem[] => {
    const cached = placesCache.get(raw);
    if (cached) return cached;
    const rows = placesRows(ctx.win, raw, ctx.isPrivate);
    rememberPlaces(raw, rows);
    return rows;
  };

  const places = (query: string): PaletteItem[] => placesDeferred(query);

  // mode === "all": commands, tabs and workspace rows scored together, then
  // Places, then a fallback row so Enter always does something.
  const unified = (raw: string, q: string): PaletteItem[] => {
    const out = scoreAndGroup([...commandPool(), ...tabPool(), ...workspacePool()], q, {
      strict: /\s/.test(raw) || raw.length > STRICT_QUERY_LENGTH,
      totalCap: ALL_TOTAL_CAP,
      sectionCaps: ALL_SECTION_CAPS,
    });
    const strongMatch = out.some((item) => !item.weak);

    let bookmarks = 0;
    let history = 0;
    let placesAdded = false;
    for (const item of places(raw)) {
      if (item.section === "Bookmarks" && bookmarks++ >= ALL_PLACES_PER_KIND) continue;
      if (item.section === "History" && history++ >= ALL_PLACES_PER_KIND) continue;
      out.push(item);
      placesAdded = true;
      if (out.length >= ALL_WITH_PLACES_CAP) break;
    }

    const fallback = navFallback(ctx.win, raw, ctx.isEditingCurrentTab());
    if (fallback.length) {
      // A URL is an unambiguous destination, so it leads. A search leads only
      // when nothing else matched; otherwise it waits at the bottom.
      if (isLikelyURL(raw) || (!strongMatch && !placesAdded)) out.unshift(...fallback);
      else out.push(...fallback);
    }
    return out;
  };

  return {
    invalidate() {
      commands = null;
      tabs = null;
      placesCache.clear();
      if (placesTimer !== null) {
        ctx.win.clearTimeout(placesTimer);
        placesTimer = null;
      }
    },

    rowsFor(filter: string): PaletteItem[] {
      const { mode, q: raw } = parseMode(filter);
      const q = raw.toLowerCase();

      if (mode === "help") {
        const rows = helpRows(ctx.setQuery);
        return raw ? scoreAndGroup(rows, q) : unhighlighted(rows);
      }

      if (!raw) {
        switch (mode) {
          case "all":
            return home();
          case "commands":
            return unhighlighted(commandPool().slice(0, MODE_HOME_CAP));
          case "tabs":
            return unhighlighted(tabPool().slice(0, MODE_HOME_CAP));
          case "workspaces":
            return unhighlighted(workspacePool().slice(0, MODE_HOME_CAP));
          default:
            // Bookmarks and history need a query; see PLACES_MIN_QUERY.
            return [];
        }
      }

      switch (mode) {
        case "tabs":
          return scoreAndGroup(tabPool(), q);
        case "commands":
          return scoreAndGroup(commandPool(), q);
        case "workspaces":
          return scoreAndGroup(workspacePool(), q);
        case "bookmarks":
        case "history": {
          const want = mode === "bookmarks" ? "Bookmarks" : "History";
          return placesSync(raw).filter((item) => item.section === want);
        }
        default:
          return unified(raw, q);
      }
    },
  };
}
