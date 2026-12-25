// Shared types and presentation constants for the command palette.
// Port of aph-browser/aph's branding/src/palette (MPL-2.0); see README.md.
export type ItemKind =
  | "go"
  | "tab"
  | "command"
  | "workspace"
  | "bookmark"
  | "history"
  | "help"
  | "search"
  | "action";

// Text glyphs, not assets: the palette lives in chrome with no icon font of
// its own, and the original's emoji set rendered inconsistently.
export const KIND_ICONS: Record<ItemKind, string> = {
  go: "\u2192",
  tab: "\u25D0",
  command: "\u2318",
  workspace: "\u2B22",
  bookmark: "\u2605",
  history: "\u25F7",
  help: "?",
  search: "\u2315",
  action: "\u26A1",
};

export type Section =
  | "Go"
  | "Tabs"
  | "Commands"
  | "Workspaces"
  | "Bookmarks"
  | "History"
  | "Help"
  | "Search";

// Render order. "Go" first and "Search" last keep Enter on a sensible default
// whatever else matched.
export const SECTION_ORDER: readonly Section[] = [
  "Go",
  "Tabs",
  "Commands",
  "Workspaces",
  "Bookmarks",
  "History",
  "Help",
  "Search",
];

// Per-section and overall row budgets: a 4000-tab session must not paint 4000
// rows, and no single section may crowd out the others.
export const SECTION_CAP = 15;
export const TOTAL_CAP = 100;

// Highlight index sets per field (title, sub, hint).
export interface Highlight {
  t: Set<number>;
  s: Set<number>;
  h: Set<number>;
}

export interface PaletteItem {
  title: string;
  sub?: string;
  hint?: string;
  kind?: ItemKind;
  section?: Section;
  icon?: string;
  // Favicon URL for tab, bookmark and history rows.
  image?: string;
  // Enter.
  run(): void;
  // Alt+Enter / Shift+Enter: open in a disposable container.
  runInTemp?(): void;
  // Leave the palette open after run() (help rows, toggles).
  keepOpen?: boolean;
  // The tab a row stands for, so Ctrl+W can close it in place.
  tabRef?: MozTab;
  // Highlight supplied by the producer when it scored the row itself.
  hl?: Highlight;
  // Workspace this row belongs to or targets; renders as a badge on the hint.
  wsId?: string;
  // Set by the ranker: the match was scattered or typo-corrected.
  weak?: boolean;
}
