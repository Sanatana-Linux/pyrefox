// Command frecency: frequently and recently run rows float up. Port of
// aph-browser/aph's branding/src/palette/06-frecency.js (MPL-2.0); see README.md.
//
// Persisted as JSON in a pref so it survives restarts. Best-effort throughout:
// a broken or absent pref costs ranking quality, never the palette.
//
// Changes from the original: one module-level store instead of a shared `let`
// reached across files, pref writes go through a single guarded helper, and
// the cap is applied on save rather than being re-sorted on every read.
import type { PaletteItem } from "./types";

const PREF = "pyrefox.commandPalette.frecency";
const MAX_ENTRIES = 100;

interface Entry {
  uses: number;
  last: number;
}

let store: Record<string, Entry> | null = null;

function load(): Record<string, Entry> {
  if (store) return store;
  store = {};
  try {
    const raw = Services.prefs.getStringPref(PREF, "");
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") store = parsed as Record<string, Entry>;
    }
  } catch {
    store = {};
  }
  return store;
}

function save(): void {
  const map = store;
  if (!map) return;
  const keys = Object.keys(map);
  if (keys.length > MAX_ENTRIES) {
    // Drop the least recently used down to the cap.
    const doomed = keys
      .sort((a, b) => (map[a]!.last || 0) - (map[b]!.last || 0))
      .slice(0, keys.length - MAX_ENTRIES);
    for (const k of doomed) delete map[k];
  }
  try {
    (Services.prefs as unknown as { setStringPref(n: string, v: string): void }).setStringPref(
      PREF,
      JSON.stringify(map),
    );
  } catch {
    /* a read-only pref service costs ranking, not function */
  }
}

// Command titles carry live counts ("Close 5 Tabs"), so normalise the digits
// out before using the title as an identity.
function idFor(item: Pick<PaletteItem, "title">): string {
  return String(item.title || "")
    .replace(/\b\d+ Tabs\b/, "Tab")
    .replace(/\b\d+\b/g, "#");
}

// 0..150: five points per use capped at 100, plus a recency kick that halves
// over about a week. Tabs and Places rows get the usage part only, so an MRU
// tab list keeps its own order instead of being reshuffled by old habits.
export function frecencyBoost(item: PaletteItem): number {
  const id = idFor(item);
  const entry = id ? load()[id] : undefined;
  if (!entry) return 0;

  const uses = Math.min(100, (entry.uses || 0) * 5);
  const isCommand =
    item.kind === "command" || item.section === "Commands" || item.section === "Workspaces";
  if (!isCommand) return uses;

  const age = Date.now() - (entry.last || 0);
  const day = 86_400_000;
  const recency = age < 0 ? 0 : age < day ? 50 : age < 3 * day ? 25 : age < 7 * day ? 10 : 0;
  return uses + recency;
}

export function recordUse(item: PaletteItem): void {
  const id = idFor(item);
  if (!id) return;
  const map = load();
  const prev = map[id] ?? { uses: 0, last: 0 };
  map[id] = { uses: prev.uses + 1, last: Date.now() };
  save();
}
