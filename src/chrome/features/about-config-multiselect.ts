// Port of the theme's JS/AboutConfigMultipleSelection.uc.js (NightsoN). Adds a
// checkbox per about:config row, Ctrl/Cmd-click and Shift-click selection, and
// Ctrl+C plus a toolbar button that copy the selection as user_pref() lines.
// Selection is kept by pref name, so it survives the table being rebuilt.
//
// about:config is a parent-process page inside a tab <browser>, so this
// browser-window feature reaches it through <browser>.contentDocument.
import type { Feature } from "../feature";

interface ConfigBrowser {
  isRemoteBrowser?: boolean;
  contentDocument?: Document | null;
}
interface ProgressBrowser {
  tabs: { linkedBrowser?: unknown }[];
  addTabsProgressListener(listener: object): void;
  removeTabsProgressListener(listener: object): void;
}
interface PrefsT {
  getPrefType(name: string): number;
  getBoolPref(name: string): boolean;
  getIntPref(name: string): number;
  getStringPref(name: string): string;
}
interface PrefTypes {
  PREF_BOOL: number;
  PREF_INT: number;
  PREF_STRING: number;
}
interface ConfigWindow extends Window {
  gBrowser: TabBrowser;
}

/** Documents already wired; shared by all windows since each doc is unique. */
const installed = new WeakSet<Document>();

function configDoc(browser: unknown): Document | null {
  const b = browser as ConfigBrowser | null;
  if (!b || b.isRemoteBrowser) return null;
  try {
    const doc = b.contentDocument;
    return doc?.location?.href?.startsWith("about:config") ? doc : null;
  } catch {
    return null;
  }
}

function formatPref(name: string): string | null {
  const P = Services.prefs as unknown as PrefsT;
  const T = Ci.nsIPrefBranch as PrefTypes;
  const n = JSON.stringify(name);
  try {
    switch (P.getPrefType(name)) {
      case T.PREF_BOOL:
        return `user_pref(${n}, ${P.getBoolPref(name)});`;
      case T.PREF_INT:
        return `user_pref(${n}, ${P.getIntPref(name)});`;
      case T.PREF_STRING:
        return `user_pref(${n}, ${JSON.stringify(P.getStringPref(name))});`;
    }
  } catch {
    /* pref disappeared between selection and copy */
  }
  return null;
}

const prefName = (row: Element) => row.querySelector("th")?.textContent?.trim() || "";
const isPrefRow = (row: Element) =>
  row.tagName === "TR" && !row.classList.contains("add") && !!row.querySelector("th") && !!row.querySelector("td.cell-value");

function applyRowState(row: HTMLElement, on: boolean): void {
  if (on) {
    row.style.outline = "2px solid Highlight";
    row.style.outlineOffset = "-2px";
    row.style.backgroundColor = "rgba(0, 120, 215, 0.12)";
  } else {
    row.style.removeProperty("outline");
    row.style.removeProperty("outline-offset");
    row.style.removeProperty("background-color");
  }
}

function install(doc: Document): void {
  const table = doc.getElementById("prefs");
  const win = doc.defaultView as (Window & { MutationObserver: typeof MutationObserver }) | null;
  if (!table || !win) return;
  installed.add(doc);

  const selected = new Set<string>();
  let lastRow: HTMLTableRowElement | null = null;

  // The first cell is a checkbox for pref rows, and an empty cell for the
  // "add new pref" row so the fixed table layout stays aligned.
  const ensureSelectCell = (row: HTMLTableRowElement, withCheckbox: boolean) => {
    let cell = row.querySelector<HTMLTableCellElement>(":scope > td.uc-select-cell");
    if (cell) return cell;
    cell = doc.createElement("td");
    cell.className = "uc-select-cell";
    cell.style.cssText = "width:28px;padding:0 8px;text-align:center;vertical-align:middle;";
    if (withCheckbox) {
      cell.style.cursor = "pointer";
      const box = doc.createElement("input");
      box.type = "checkbox";
      box.className = "uc-select-checkbox";
      box.title = "Select this preference";
      // Keep the click from reaching the row, which would start editing.
      box.addEventListener("click", (e) => e.stopPropagation());
      box.addEventListener("change", () => {
        const name = prefName(row);
        if (!name) return;
        if (box.checked) selected.add(name);
        else selected.delete(name);
        applyRowState(row, box.checked);
      });
      cell.appendChild(box);
    }
    row.insertBefore(cell, row.firstChild);
    return cell;
  };

  const syncRow = (row: HTMLTableRowElement) => {
    if (!isPrefRow(row)) return;
    const box = ensureSelectCell(row, true).querySelector("input");
    const name = prefName(row);
    const on = !!name && selected.has(name);
    if (box) box.checked = on;
    applyRowState(row, on);
  };
  const syncAll = () => {
    for (const row of table.querySelectorAll("tr")) {
      if (row.classList.contains("add")) ensureSelectCell(row, false);
      else syncRow(row);
    }
  };
  const setSelected = (row: HTMLTableRowElement, on: boolean) => {
    const name = prefName(row);
    if (!name) return;
    if (on) selected.add(name);
    else selected.delete(name);
    syncRow(row);
  };
  const clearSelection = () => {
    selected.clear();
    lastRow = null;
    syncAll();
  };
  const copySelection = () => {
    const text = [...selected].map(formatPref).filter(Boolean).join("\n");
    if (!text) return;
    Cc["@mozilla.org/widget/clipboardhelper;1"]
      .getService<{ copyString(s: string): void }>(Ci.nsIClipboardHelper)
      .copyString(text);
  };

  const onTableClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (!target || target.closest("button, input, label, a, select")) return;
    const row = target.closest("tr");
    if (!row || !table.contains(row) || !isPrefRow(row)) return;
    const name = prefName(row);
    const on = !!name && selected.has(name);
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      setSelected(row, !on);
      lastRow = row;
    } else if (event.shiftKey && lastRow && table.contains(lastRow)) {
      const rows = [...table.querySelectorAll("tr")].filter(isPrefRow);
      const a = rows.indexOf(lastRow);
      const b = rows.indexOf(row);
      if (a >= 0 && b >= 0) {
        selected.clear();
        for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
          const n = prefName(rows[i]);
          if (n) selected.add(n);
        }
        lastRow = row;
        syncAll();
      }
    } else if (!on) {
      clearSelection();
      lastRow = row;
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c" && selected.size) {
      event.preventDefault();
      event.stopPropagation();
      copySelection();
    } else if (event.key === "Escape") {
      clearSelection();
    }
  };

  table.addEventListener("click", onTableClick);
  doc.addEventListener("keydown", onKeyDown, true);
  // Re-sync as rows are rebuilt; clear the selection when the filter changes.
  const observer = new win.MutationObserver(() => syncAll());
  observer.observe(table, { childList: true, subtree: true });
  const search = doc.getElementById("about-config-search");
  search?.addEventListener("input", clearSelection);

  const toolbar = doc.getElementById("toolbar");
  if (toolbar && !doc.getElementById("uc-multiselect-copy")) {
    const button = doc.createElement("button");
    button.id = "uc-multiselect-copy";
    button.textContent = "Copy as user_pref()";
    button.title = "Copy the selected prefs as user_pref(...) lines (Ctrl+click or tick checkboxes to multi-select)";
    button.addEventListener("click", (e) => {
      e.preventDefault();
      copySelection();
    });
    toolbar.appendChild(button);
  }
  syncAll();

  win.addEventListener(
    "unload",
    () => {
      observer.disconnect();
      table.removeEventListener("click", onTableClick);
      doc.removeEventListener("keydown", onKeyDown, true);
      search?.removeEventListener("input", clearSelection);
    },
    { once: true },
  );
}

export const aboutConfigMultiselect: Feature = {
  name: "aboutConfigMultiselect",
  init(window) {
    const win = window as ConfigWindow;
    const gb = win.gBrowser as unknown as ProgressBrowser;
    const timers = new Set<number>();

    // The table is built after DOMContentLoaded, and only once the first-run
    // warning is dismissed, so poll for it (up to 60 s, as in the theme).
    const waitForTable = (browser: unknown, tries = 0) => {
      const doc = configDoc(browser);
      if (!doc || installed.has(doc)) return;
      if (doc.getElementById("prefs")) {
        install(doc);
      } else if (tries < 300) {
        const t = win.setTimeout(() => {
          timers.delete(t);
          waitForTable(browser, tries + 1);
        }, 200);
        timers.add(t);
      }
    };

    const listener = {
      onLocationChange(browser: unknown, _wp: unknown, _req: unknown, location: MozURI | null) {
        if (location?.spec?.startsWith("about:config")) waitForTable(browser);
      },
    };
    gb.addTabsProgressListener(listener);
    for (const tab of gb.tabs) {
      if (configDoc(tab.linkedBrowser)) waitForTable(tab.linkedBrowser);
    }

    win.addEventListener(
      "unload",
      () => {
        for (const t of timers) win.clearTimeout(t);
        gb.removeTabsProgressListener(listener);
      },
      { once: true },
    );
  },
};
