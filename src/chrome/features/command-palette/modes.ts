// Prefix modes, placeholders, help rows and footer hints. Port of
// aph-browser/aph's branding/src/palette/05-modes.js (MPL-2.0); see README.md.
//
// ">" commands, "@" tabs, "#" workspaces, "?" help, "b:" bookmarks,
// "h:" history. Bare text searches everything. The single-character modes
// only trigger on the very first character, so "apple" and "history of rome"
// stay ordinary queries.
import { KIND_ICONS, type PaletteItem } from "./types";

export type Mode =
  | "all"
  | "commands"
  | "tabs"
  | "workspaces"
  | "bookmarks"
  | "history"
  | "help";

export interface ParsedQuery {
  mode: Mode;
  // The query with its mode prefix stripped.
  q: string;
}

export const PLACEHOLDER = "Type a command, tab, bookmark, history, URL, or search\u2026";

const SIGILS: Record<string, Mode> = {
  ">": "commands",
  "@": "tabs",
  "#": "workspaces",
  "?": "help",
};

const COLON_MODES: Record<string, Mode> = {
  b: "bookmarks",
  h: "history",
};

const PLACEHOLDERS: Record<Mode, string> = {
  all: PLACEHOLDER,
  commands: "Type a command\u2026  (Esc clears, ? lists modes)",
  tabs: "Type a tab title or URL\u2026  (@ tabs only)",
  workspaces: "Type a workspace or send target\u2026  (# workspaces only)",
  bookmarks: "Search bookmarks\u2026  (b: prefix)",
  history: "Search history\u2026  (h: prefix)",
  help: "Pick a mode to learn\u2026",
};

// The chip bar under the input, and the Alt+Left/Right cycle order.
export const MODE_CHIPS: readonly { mode: Mode; prefix: string; label: string }[] = [
  { mode: "all", prefix: "", label: "All" },
  { mode: "tabs", prefix: "@", label: "Tabs" },
  { mode: "workspaces", prefix: "#", label: "Workspaces" },
  { mode: "bookmarks", prefix: "b:", label: "Bookmarks" },
  { mode: "history", prefix: "h:", label: "History" },
  { mode: "commands", prefix: ">", label: "Commands" },
];

export function parseMode(raw: string): ParsedQuery {
  const s = (raw || "").trim();
  if (!s) return { mode: "all", q: "" };

  const sigil = SIGILS[s[0]!];
  if (sigil) return { mode: sigil, q: s.slice(1).trim() };

  // "x:" modes, only when a colon follows a single letter.
  const colon = /^([a-zA-Z])\s*:\s*(.*)$/.exec(s);
  const mode = colon ? COLON_MODES[colon[1]!.toLowerCase()] : undefined;
  if (colon && mode) return { mode, q: (colon[2] ?? "").trim() };

  return { mode: "all", q: s };
}

export function placeholderFor(mode: Mode): string {
  return PLACEHOLDERS[mode] ?? PLACEHOLDER;
}

// The "?" cheat-sheet. Rows that name a prefix insert it instead of running
// anything, and keep the palette open so the list can be read first.
export function helpRows(setQuery: (value: string) => void): PaletteItem[] {
  const rows: [string, string, string][] = [
    [">", "Commands", "All palette commands, e.g. >new tab"],
    ["@", "Tabs", "Open tabs only, e.g. @github. Ctrl+W closes the highlighted tab"],
    ["#", "Workspaces", "Switch or send the active tab, e.g. #work"],
    ["b:", "Bookmarks", "Bookmark search only, e.g. b:github"],
    ["h:", "History", "History search only, e.g. h:docs"],
    ["?", "Help", "This cheat-sheet"],
    ["Tab", "Autocomplete", "Fills the selected row title into the input"],
    ["Alt+1-9", "Quick pick", "Runs the Nth visible row"],
    ["Alt+Enter", "Temp container", "Opens URLs in a disposable container"],
    ["Ctrl+N/P", "Navigate", "Moves the selection without the arrow keys"],
    ["Ctrl+W", "Close tab", "Closes the highlighted tab, palette stays open"],
  ];
  return rows.map(([key, title, sub]) => ({
    title: `${key}  ${title}`,
    sub,
    hint: "Help",
    kind: "help",
    section: "Help",
    icon: KIND_ICONS.help,
    keepOpen: true,
    // Only the short sigils are insertable; "Alt+Enter" is a key, not a prefix.
    run: () => setQuery(key.length <= 2 ? key : ""),
  }));
}

export function footerHintFor(mode: Mode, count: number): string {
  const n = `${count} result${count === 1 ? "" : "s"}`;
  switch (mode) {
    case "tabs":
      return `${n} \u00B7 \u2191\u2193 \u00B7 Enter switch \u00B7 Ctrl+W close \u00B7 Esc clear`;
    case "commands":
      return `${n} \u00B7 \u2191\u2193 navigate \u00B7 Enter run \u00B7 Tab complete \u00B7 Esc clear`;
    case "workspaces":
      return `${n} \u00B7 Enter switch or send \u00B7 Esc clear`;
    case "bookmarks":
    case "history":
      return `${n} \u00B7 Enter open \u00B7 Alt+Enter temp \u00B7 Esc clear`;
    case "help":
      return "Enter inserts the prefix \u00B7 Esc closes";
    default:
      return `${n} \u00B7 \u2191\u2193 navigate \u00B7 Enter open \u00B7 Alt+Enter temp \u00B7 ? modes`;
  }
}

export function emptyMessage(mode: Mode, q: string, engineName: string): string {
  switch (mode) {
    case "tabs":
      return q ? `No tabs match \u201C${q}\u201D` : "No open tabs";
    case "commands":
      return `No commands match \u201C${q}\u201D \u2014 try @ for tabs, ? for modes`;
    case "workspaces":
      return `No workspace rows match \u201C${q}\u201D`;
    case "bookmarks":
      return q.length < 2 ? "Type 2+ characters to search bookmarks" : `No bookmarks match \u201C${q}\u201D`;
    case "history":
      return q.length < 2 ? "Type 2+ characters to search history" : `No history matches \u201C${q}\u201D`;
    default:
      return `No results for \u201C${q}\u201D \u2014 Enter searches ${engineName}`;
  }
}
