// Port of the theme's JS/space_and_separator_restorer.uc.js (Aris-t2). Adds a
// "Configuration Toolbar" that is visible only in customize mode and holds
// Space, Separator and Flexible Space items, so they can be dragged onto any
// toolbar again. CSS is copied verbatim from the theme.
import type { Feature } from "../feature";

const TOOLBAR_ID = "configuration_toolbar";

const CSS = `
#configuration_toolbar {
  appearance: none !important;
  background-color: var(--toolbar-bgcolor);
  background-image: var(--toolbar-bgimage);
  background-clip: padding-box;
  color: var(--toolbar-color, inherit);
}
#main-window:not([customizing]) #configuration_toolbar {
  visibility: collapse;
}
#main-window[customizing] #configuration_toolbar #tb_config_tb_label {
  font-weight: bold !important;
}
#main-window[customizing] #configuration_toolbar :is(#spacer,#separator,#spring) {
  margin-inline-start: 20px;
}
#main-window[customizing] #configuration_toolbar :is(#wrapper-spacer,#wrapper-separator,#wrapper-spring) .toolbarpaletteitem-label {
  display: block !important;
  margin-inline-end: 20px;
}
#main-window[customizing] #wrapper-spacer #spacer {
  margin: 2px 0 !important;
}
#main-window[customizing] #configuration_toolbar #wrapper-spring #spring {
  margin: -1px 0 !important;
  min-width: 80px !important;
}
#main-window[customizing] #configuration_toolbar > * {
  padding: 2px !important;
}
#main-window[customizing] #configuration_toolbar > :is(#wrapper-spacer,#wrapper-separator,#wrapper-spring) {
  border: 1px dotted !important;
  margin-inline-start: 2px !important;
  margin-inline-end: 2px !important;
}
#main-window[customizing] toolbarspacer {
  border: 1px solid !important;
}
toolbar[orient="vertical"] toolbarseparator {
  appearance: none !important;
  border-top: 1px solid rgba(15,17,38, 0.5) !important;
  border-bottom: 1px solid rgba(255,255,255, 0.3) !important;
  margin: 2px 2px !important;
  height: 1px !important;
}
toolbar[orient="vertical"] toolbarspacer {
  appearance: none !important;
  height: 18px !important;
  width: 18px !important;
}
#customization-palette toolbarpaletteitem[id^="wrapper-customizableui-special-spring"],
#customization-palette-container :is(#spring,#wrapper-spring) {
  display: none !important;
}
#main-window:not([customizing]) toolbar:not(#configuration_toolbar) toolbarspring {
  max-width: 100% !important;
}
`;

interface StyleSheetService {
  AGENT_SHEET: number;
  sheetRegistered(uri: MozURI, type: number): boolean;
  loadAndRegisterSheet(uri: MozURI, type: number): void;
}
interface CustomizableUIT {
  registerArea(id: string, props: object): void;
  registerToolbarNode(node: Element): void;
}
interface RestorerWindow extends Window {
  CustomizableUI: CustomizableUIT;
  gBrowser: TabBrowser;
}
type XULDocument = Document & { createXULElement(tag: string): Element };

function xul(doc: XULDocument, tag: string, attrs: Record<string, string>): Element {
  const el = doc.createXULElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

const item = (label: string, extra: Record<string, string> = {}) => ({
  class: "chromeclass-toolbar-additional",
  "customizableui-areatype": "toolbar",
  removable: "false",
  label,
  ...extra,
});

export const spaceSeparatorRestorer: Feature = {
  name: "spaceSeparatorRestorer",
  init(window) {
    const win = window as RestorerWindow;
    const doc = win.document as XULDocument;
    // The theme's blank-tab workaround.
    try {
      const b = win.gBrowser.selectedBrowser as unknown as Element | null;
      if (b?.getAttribute("blank")) b.removeAttribute("blank");
    } catch {
      /* ignore */
    }
    if (doc.getElementById(TOOLBAR_ID)) return;
    try {
      const tb = xul(doc, "toolbar", {
        id: TOOLBAR_ID,
        customizable: "true",
        class: "toolbar-primary chromeclass-toolbar browser-toolbar customization-target",
        mode: "icons",
        iconsize: "small",
        toolboxid: "navigator-toolbox",
        lockiconsize: "true",
        ordinal: "1005",
        defaultset: "toolbarspacer,toolbarseparator",
      });
      doc.querySelector("#navigator-toolbox")?.appendChild(tb);
      win.CustomizableUI.registerArea(TOOLBAR_ID, { legacy: true });
      win.CustomizableUI.registerToolbarNode(tb);
      const title = "Configuration Toolbar: ";
      tb.append(
        xul(doc, "label", { id: "tb_config_tb_label", label: title, value: title, removable: "false" }),
        xul(doc, "toolbarspacer", { id: "spacer", ...item("Space") }),
        xul(doc, "toolbarseparator", { id: "separator", ...item("Separator") }),
        xul(doc, "toolbarspring", { id: "spring", ...item("Flexible Space", { flex: "1" }) }),
      );
      const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService<StyleSheetService>(
        Ci.nsIStyleSheetService,
      );
      const uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(CSS));
      if (!sss.sheetRegistered(uri, sss.AGENT_SHEET)) sss.loadAndRegisterSheet(uri, sss.AGENT_SHEET);
    } catch {
      /* the theme swallows errors here too (e.g. area already registered) */
    }
  },
};
