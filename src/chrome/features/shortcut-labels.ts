// Label and hotkey helpers for shortcut-cheatsheet.ts, from the theme's
// JS/shortcutCheatsheet.uc.js.

const IS_MAC = (() => {
  try {
    return (Services.appinfo as unknown as { OS?: string }).OS === "Darwin";
  } catch {
    return false;
  }
})();
const ACCEL_LABEL = IS_MAC ? "⌘" : "Ctrl";
const ALT_LABEL = IS_MAC ? "⌥" : "Alt";

const KEYCODE_LABELS: Record<string, string> = {
  VK_LEFT: "←",
  VK_RIGHT: "→",
  VK_UP: "↑",
  VK_DOWN: "↓",
  VK_DELETE: "Del",
  VK_BACK: "Backspace",
  VK_RETURN: "Enter",
  VK_ESCAPE: "Esc",
  VK_TAB: "Tab",
  VK_SPACE: "Space",
  VK_HOME: "Home",
  VK_END: "End",
  VK_PAGE_UP: "PgUp",
  VK_PAGE_DOWN: "PgDn",
  VK_INSERT: "Insert",
};

function normalizeModifiers(raw: string | null): string[] {
  const parts = String(raw || "")
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((m) => m.toLowerCase());
  const out: string[] = [];
  if (parts.includes("control")) out.push(IS_MAC ? "⌃" : "Ctrl");
  if (parts.includes("accel")) out.push(ACCEL_LABEL);
  if (parts.includes("alt")) out.push(ALT_LABEL);
  if (parts.includes("shift")) out.push("Shift");
  if (parts.includes("meta")) out.push(IS_MAC ? "⌘" : "Meta");
  return out;
}

function keyLabel(keyEl: Element): string {
  const code = keyEl.getAttribute("keycode");
  if (code) return KEYCODE_LABELS[code] ?? (code.startsWith("VK_") ? code.slice(3) : code);
  const key = keyEl.getAttribute("key");
  if (!key) return "";
  if (key.startsWith("VK_")) return KEYCODE_LABELS[key] || key.slice(3);
  return key.length === 1 ? key.toUpperCase() : key;
}

/** "Ctrl+Shift+T" style label for a XUL <key>, or "" if it has no key. */
export function shortcutLabel(keyEl: Element): string {
  const key = keyLabel(keyEl);
  if (!key) return "";
  return [...normalizeModifiers(keyEl.getAttribute("modifiers")), key].join("+");
}

export const KEY_OVERRIDES: Record<string, { name: string; category: string } | undefined> = {
  "vaporfox-shortcut-cheatsheet-key": { name: "Open shortcut cheat-sheet", category: "Interface" },
  "qt-key-open": { name: "Open current tab in Quick Tab", category: "QuickTabs" },
  "qt-key-close": { name: "Close focused Quick Tab", category: "QuickTabs" },
  "qt-key-search-selection": { name: "Search selection in Quick Tab", category: "QuickTabs" },
};

// Native commands usually share a menu item that carries the Fluent label;
// these are used only when no such item exists.
export const COMMAND_LABEL_FALLBACKS: Record<string, string | undefined> = {
  cmd_newNavigator: "New Window",
  cmd_newNavigatorTabNoEvent: "New Tab",
  "Browser:OpenLocation": "Focus Address Bar",
  "Tools:Search": "Search",
  "Tools:Downloads": "Downloads",
  "Tools:Addons": "Add-ons",
  "Browser:OpenFile": "Open File",
  "Browser:SavePage": "Save Page",
  cmd_print: "Print",
  cmd_close: "Close Tab",
  cmd_closeWindow: "Close Window",
  "Browser:Back": "Back",
  "Browser:Forward": "Forward",
  "Browser:Reload": "Reload",
  "Browser:ReloadSkipCache": "Reload (skip cache)",
  "Browser:ShowAllHistory": "Show All History",
  "View:FullScreen": "Toggle Full Screen",
  "View:ReaderView": "Toggle Reader View",
  "View:PictureInPicture": "Toggle Picture-in-Picture",
  "Browser:DuplicateTab": "Duplicate Tab",
  "Browser:NextTab": "Next Tab",
  "Browser:PrevTab": "Previous Tab",
  "Browser:ShowAllTabs": "Show All Tabs",
  "History:UndoCloseTab": "Reopen Closed Tab",
  "History:UndoCloseWindow": "Reopen Closed Window",
  "Tools:Sanitize": "Clear Recent History",
  "Tools:PrivateBrowsing": "New Private Window",
  "Browser:Screenshot": "Take Screenshot",
};

export function prettifyCommand(command: string | null): string {
  if (!command) return "";
  return command
    .replace(/^(Browser|Tools|View|History|placesCmd|cmd):?/, "")
    .replace(/[:_]/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\bNo Event\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const TAB_COMMANDS = new Set([
  "Browser:NextTab",
  "Browser:PrevTab",
  "Browser:DuplicateTab",
  "Browser:ShowAllTabs",
  "Browser:AddTabSplitView",
]);

export function categoryFor(command: string | null, keyEl?: Element | null): string {
  if (keyEl?.getAttribute("internal") === "true") return "Editing";
  if (!command) return "Interface";
  if (command.startsWith("Tools:")) return "Tools";
  if (command.startsWith("View:")) return "View";
  if (command.startsWith("History:")) return "History";
  if (command.startsWith("placesCmd")) return "Places";
  if (TAB_COMMANDS.has(command)) return "Tabs";
  if (command.startsWith("Browser:") && /OpenLocation|Back|Forward|Reload|Stop/.test(command)) return "Navigation";
  return "Browser";
}

export function hostOf(url: string | undefined): string {
  try {
    return new URL(url ?? "").hostname || url || "Web panel";
  } catch {
    return url || "Web panel";
  }
}

export interface ParsedHotkey {
  key: string;
  keycode: string;
  modifiers: string;
}

/** Parse "Ctrl+Alt+K" into XUL <key> attributes. Ctrl maps to accel. */
export function parseHotkey(raw: string): ParsedHotkey | null {
  const parts = String(raw || "")
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const key = parts.pop();
  if (!key) return null;
  const modifiers: string[] = [];
  for (const part of parts.map((p) => p.toLowerCase())) {
    if (part === "ctrl" || part === "control") modifiers.push("accel");
    else if (part === "alt") modifiers.push("alt");
    else if (part === "shift") modifiers.push("shift");
    else if (part === "meta" || part === "cmd") modifiers.push("meta");
  }
  const isKeycode =
    /^VK_/.test(key) ||
    /^F\d{1,2}$/i.test(key) ||
    /^(Left|Right|Up|Down|Home|End|PageUp|PageDown|Delete|Backspace|Enter|Escape|Tab|Space)$/i.test(key);
  return {
    key: isKeycode ? "" : key,
    keycode: isKeycode ? (key.startsWith("VK_") ? key : `VK_${key.toUpperCase()}`) : "",
    modifiers: modifiers.join(","),
  };
}
