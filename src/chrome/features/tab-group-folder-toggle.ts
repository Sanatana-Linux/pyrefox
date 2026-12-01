// Port of the theme's JS/tabGroupFolderToggle.uc.js (adapted from Better
// Advanced Tab Groups). Adds a "Switch to Folder/Group" button to the native
// tab-group editor panel and persists the mode per group in
// userChrome.tabGroup.folderToggle.states (JSON: group id -> 1 folder, 2 group).
//
// Folder mode (groups="1") keeps the group collapsed; clicking or Enter/Space on
// it expands it temporarily, and the next outside click, tab selection or Esc
// collapses it again. Group mode (groups="2") stays expanded.
//
// Changes from the theme:
// - The agent sheet is app-wide and stays registered. The theme unregistered it
//   when the registering window closed, unstyling every other window.
// - Pending collapse frames/timers are cancelled on unload.
// - No window.tabGroupFolderToggle global, unused observers array or
//   body init attribute (the feature runs once per window).
import type { Feature } from "../feature";

const PREF = "userChrome.tabGroup.folderToggle.states";
const BUTTON_ID = "tab-group-folder-toggle-button";
const TEMP_ATTR = "data-temp-expanded";

// Only styles the label; overriding display/overflow/size on <tab-group>
// caused reflow hangs when the editor popup opened (per the theme).
const CSS = `
tab-group[groups="1"] .tab-group-label-container {
  border-radius: calc(var(--firefoxcss-border-radius) + 2px) !important;
  transition: background-color 0.2s ease;
}
tab-group[groups="1"] .tab-group-label-container:hover {
  background-color: var(--firefoxcss-tab-hover-bg-color) !important;
}
tab-group[groups="1"] .tab-group-label-container > label {
  position: relative !important;
  max-width: 100% !important;
  padding-top: 5px !important;
  padding-bottom: 6px !important;
  padding-inline: 0.9em 0.9em !important;
  padding-left: 29px !important;
  background: transparent !important;
  border: unset !important;
  font-weight: 600 !important;
  text-align: unset !important;
  color: var(--firefoxcss-non-active-tabs) !important;
}
tab-group[groups="1"] .tab-group-label-container > label::before {
  content: "" !important;
  position: absolute !important;
  left: 5px !important;
  top: 50%;
  transform: translateY(-50%);
  width: 19px !important;
  height: 19px !important;
  background-color: var(--toolbarbutton-icon-fill) !important;
  mask-size: contain;
  mask-repeat: no-repeat;
  background-size: contain !important;
  background-repeat: no-repeat !important;
  pointer-events: none !important;
}
@media -moz-pref("sidebar.verticalTabs") {
  tab-group[groups="1"] .tabbrowser-tab {
    border-left: 2px solid var(--firefoxcss-tab-group-range-line) !important;
  }
}
tab-group[groups="1"][collapsed] .tab-group-label-container > label::before {
  transform: translateY(-50%) !important;
}
tab-group[groups="2"] .tab-group-label-container > label {
  max-width: min-content !important;
  padding-left: 10px !important;
  padding-top: 5px !important;
  padding-bottom: 6px !important;
  padding-inline: 0.9em 0.9em !important;
  background: transparent !important;
  border: unset !important;
  font-weight: 600 !important;
  text-align: unset !important;
  color: var(--firefoxcss-non-active-tabs) !important;
}
`;

const BUTTON_STYLE = `
  order: 2;
  display: block;
  font-size: 12px;
  font-weight: 400;
  color: inherit;
  background: none;
  border: none;
  padding: 6px 0 6px 40px;
  text-align: left;
  width: 100%;
  min-height: 36px;
  cursor: pointer;
  line-height: 20px;
  border-radius: var(--arrowpanel-menuitem-border-radius, 4px);
`;

interface StyleSheetService {
  AGENT_SHEET: number;
  sheetRegistered(uri: MozURI, type: number): boolean;
  loadAndRegisterSheet(uri: MozURI, type: number): void;
}
interface StringPrefs {
  getStringPref(name: string, fallback?: string): string;
  setStringPref(name: string, value: string): void;
}
type XULDocument = Document & { createXULElement(tag: string): Element };
type States = Record<string, number>;

const prefs = () => Services.prefs as unknown as StringPrefs;

function loadStates(): States {
  try {
    return JSON.parse(prefs().getStringPref(PREF, "{}")) as States;
  } catch (e) {
    console.error("[TabGroupFolderToggle] Failed to load states:", e);
    return {};
  }
}

function saveStates(states: States): void {
  try {
    prefs().setStringPref(PREF, JSON.stringify(states));
  } catch (e) {
    console.error("[TabGroupFolderToggle] Failed to save states:", e);
  }
}

function registerSheet(): void {
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService<StyleSheetService>(
    Ci.nsIStyleSheetService,
  );
  const uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(CSS));
  if (!sss.sheetRegistered(uri, sss.AGENT_SHEET)) sss.loadAndRegisterSheet(uri, sss.AGENT_SHEET);
}

const closest = (target: EventTarget | null, sel: string): Element | null =>
  (target as Element | null)?.closest?.(sel) ?? null;

export const tabGroupFolderToggle: Feature = {
  name: "tabGroupFolderToggle",
  init(window) {
    const win = window;
    const doc = win.document as XULDocument;
    const states = loadStates();
    const save = () => saveStates(states);

    let active: Element | null = null;
    let tempExpanded: Element | null = null;
    let bootFrame = 0;
    let collapseFrame = 0;
    let collapseTimer = 0;
    let editorPopup: Element | null = null;
    let tabContainer: Element | null = null;

    /* ------------------------------------------------- persisted modes */
    const ensureState = (g: Element) => {
      const id = g.id;
      if (!id) return;
      if (states[id] === undefined) {
        states[id] = 1;
        save();
      }
      if (!g.hasAttribute("groups")) g.setAttribute("groups", states[id] === 1 ? "1" : "2");
    };
    const applySavedStates = () => {
      for (const g of doc.querySelectorAll("tab-group")) {
        if (!g.id) continue;
        ensureState(g);
        if (states[g.id] === 1 && !g.hasAttribute("collapsed")) g.setAttribute("collapsed", "true");
      }
    };

    /* ------------------------------------------------- editor button */
    const updateLabel = (button: Element) => {
      const isGroup = active ? active.getAttribute("groups") === "2" : true;
      button.textContent = isGroup ? "Switch to Folder" : "Switch to Group";
    };
    const onToggle = (button: Element) => {
      const g = active;
      if (!g) {
        console.warn("[TabGroupFolderToggle] No active tab group found to toggle.");
        return;
      }
      const next = g.getAttribute("groups") === "2" ? "1" : "2";
      g.setAttribute("groups", next);
      if (next === "1") {
        g.setAttribute("collapsed", "true");
        g.removeAttribute(TEMP_ATTR);
        tempExpanded = null;
      } else {
        g.removeAttribute("collapsed");
      }
      states[g.id] = Number(next);
      save();
      updateLabel(button);
    };
    const injectButton = () => {
      const anchor = doc.getElementById("tabGroupEditor_ungroupTabs");
      if (!anchor || doc.getElementById(BUTTON_ID)) return;
      const button = doc.createXULElement("button") as HTMLElement;
      button.id = BUTTON_ID;
      button.className = "subviewbutton";
      button.setAttribute("flex", "1");
      button.style.cssText = BUTTON_STYLE;
      updateLabel(button);
      button.addEventListener("mouseenter", () => {
        button.style.backgroundColor = "var(--panel-item-hover-bgcolor, hsla(0, 0%, 60%, 0.25))";
      });
      button.addEventListener("mouseleave", () => {
        button.style.backgroundColor = "transparent";
      });
      button.addEventListener("click", () => onToggle(button));
      anchor.parentNode?.insertBefore(button, anchor.nextSibling);
    };

    const setActive = (g: Element) => {
      active = g;
      ensureState(g);
      if (g.getAttribute("groups") === "1" && !g.hasAttribute("collapsed")) g.setAttribute("collapsed", "true");
      const button = doc.getElementById(BUTTON_ID);
      if (button) updateLabel(button);
    };

    // Listen on the editor's popup, and only when it is shown, rather than
    // observing the panel's internal mutations (which hung in the theme).
    const onEditorShown = () => {
      injectButton();
      const button = doc.getElementById(BUTTON_ID);
      if (active && button) updateLabel(button);
    };
    const onContextMenu = (e: Event) => {
      const g = closest(e.target, "tab-group");
      if (g) setActive(g);
    };
    const onAnyPopupShown = () => {
      const groupId = doc.querySelector(".tab-group-editor-panel")?.getAttribute("data-group");
      const g = groupId ? doc.getElementById(groupId) : null;
      if (g) setActive(g);
    };

    /* ------------------------------------------- temporary expansion */
    const collapseTemp = () => {
      const g = tempExpanded;
      if (!g) return;
      g.setAttribute("collapsed", "true");
      g.removeAttribute(TEMP_ATTR);
      tempExpanded = null;
    };
    // Let Firefox finish selecting the tab before collapsing.
    const scheduleCollapse = () => {
      if (!tempExpanded) return;
      collapseFrame = win.requestAnimationFrame(() => {
        collapseTimer = win.setTimeout(collapseTemp, 50);
      });
    };
    const onTabsClick = (e: Event) => {
      const g = closest(e.target, "tab-group[groups='1']");
      if (tempExpanded && tempExpanded !== g) {
        collapseTemp();
        return;
      }
      if (!g) return;
      if (closest(e.target, "tab")) {
        scheduleCollapse();
        return;
      }
      if (g.hasAttribute("collapsed")) {
        tempExpanded = g;
        g.setAttribute(TEMP_ATTR, "true");
        g.removeAttribute("collapsed");
      } else if (g.hasAttribute(TEMP_ATTR)) {
        collapseTemp();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!tempExpanded) return;
      if (e.key === "Escape") {
        collapseTemp();
      } else if ((e.key === "Enter" || e.key === " ") && doc.activeElement?.closest("tab-group") === tempExpanded) {
        scheduleCollapse();
      }
    };

    /* ------------------------------------------------------ lifecycle */
    const start = () => {
      tabContainer = doc.getElementById("tabbrowser-tabs");
      if (!tabContainer) {
        bootFrame = win.requestAnimationFrame(start);
        return;
      }
      registerSheet();
      applySavedStates();
      injectButton();
      editorPopup = doc.querySelector(".tab-group-editor-panel")?.closest("panel, menupopup, popup") ?? null;
      editorPopup?.addEventListener("popupshown", onEditorShown);
      doc.addEventListener("contextmenu", onContextMenu);
      doc.addEventListener("popupshown", onAnyPopupShown);
      tabContainer.addEventListener("click", onTabsClick);
      doc.addEventListener("keydown", onKeyDown);
    };
    start();

    win.addEventListener(
      "unload",
      () => {
        win.cancelAnimationFrame(bootFrame);
        win.cancelAnimationFrame(collapseFrame);
        win.clearTimeout(collapseTimer);
        editorPopup?.removeEventListener("popupshown", onEditorShown);
        doc.removeEventListener("contextmenu", onContextMenu);
        doc.removeEventListener("popupshown", onAnyPopupShown);
        tabContainer?.removeEventListener("click", onTabsClick);
        doc.removeEventListener("keydown", onKeyDown);
        doc.getElementById(BUTTON_ID)?.remove();
      },
      { once: true },
    );
  },
};
