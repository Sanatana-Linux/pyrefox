// Port of the theme's JS/extendedStatusbar.uc.js (Aris, py). Adds a
// customizable bottom toolbar (#addonbar) that hosts #statuspanel, so link
// previews show in the bar, and mirrors the #navigator-toolbox delegated
// mousedown handlers for buttons placed on it (downloads, all tabs,
// extensions, account). #library-button is left to libraryRedirect.
//
// Dropped: the theme's compact_buttons CSS (hard-coded off).
import type { Feature } from "../feature";

const BAR_ID = "addonbar";
const LABEL = "Add-on Bar";
const FILL = "var(--firefoxcss-sidebar-end-bg-color, var(--in-content-page-background))";

const CSS = `
#addonbar toolbarpaletteitem[place=toolbar][id^=wrapper-customizableui-special-spring],
#addonbar toolbarspring {
  -moz-box-flex: 1 !important;
  min-width: unset !important;
  width: unset !important;
  max-width: unset !important;
}
#main-window[customizing] #addonbar {
  outline: 1px dashed !important;
  outline-offset: -2px !important;
}
#addonbar {
  border-radius: 0;
  -moz-appearance: none !important;
  appearance: none !important;
  background-color: ${FILL} !important;
  background-image: var(--firefoxcss-sidebar-texture) !important;
  background-repeat: repeat !important;
  background-size: auto !important;
  -moz-window-dragging: no-drag !important;
}
/* Keep the add-on bar's glass fill fixed when the top-level window loses
   activation; platform inactive-window painting otherwise tints this toolbar. */
:root:-moz-window-inactive #addonbar {
  -moz-appearance: none !important;
  appearance: none !important;
  background-color: ${FILL} !important;
  background-image: var(--firefoxcss-sidebar-texture) !important;
  background-repeat: repeat !important;
  background-size: auto !important;
  opacity: 1 !important;
  filter: none !important;
}
#nav-bar,
#TabsToolbar,
#PersonalToolbar,
#toolbar-menubar,
sidebar-main,
#sb2-main,
#browser #sidebar-box,
#sb2-toolbar {
  -moz-appearance: none !important;
  background-color: ${FILL} !important;
  background-image: var(--firefoxcss-sidebar-texture) !important;
  background-repeat: repeat !important;
  background-size: auto !important;
}
#vertical-tabs {
  background-color: transparent !important;
  background-image: none !important;
}
#TabsToolbar {
  border-bottom: none !important;
  box-shadow: none !important;
}
#navigator-toolbox,
#browser,
#browserContainer,
#sb2-box {
  -moz-appearance: none !important;
  background-color: rgb(28, 28, 28) !important;
  background-image: none !important;
}
window,
#main-window,
#sidebar-container {
  -moz-appearance: none !important;
  background-color: transparent !important;
  background-image: none !important;
}
#tabbrowser-tabbox,
.browserContainer {
  border-bottom: none !important;
  box-shadow: none !important;
  outline: none !important;
}
sidebar-main {
  --sidebar-divider-image: none !important;
}
:root[lwtheme] #addonbar {
  background-color: ${FILL} !important;
  background-image: none !important;
}
:root[lwtheme][lwtheme-image='true'] #addonbar {
  background-image: none !important;
  background-color: ${FILL} !important;
  background-position: 0vw 50vh !important;
}
#main-window[sizemode='fullscreen']:not([inDOMFullscreen='true']) #addonbar {
  visibility: visible !important;
  display: block !important;
  min-height: 26px !important;
  height: 26px !important;
  max-height: 26px !important;
  background-color: ${FILL} !important;
  background-image: var(--firefoxcss-sidebar-texture) !important;
}
#addonbar toolbarbutton {
  background-color: transparent !important;
  background-image: none !important;
  border: none !important;
}
#unified-extensions-button[hidden] {
  visibility: visible !important;
  display: flex !important;
}
`;

interface StyleSheetService {
  AGENT_SHEET: number;
  sheetRegistered(uri: MozURI, type: number): boolean;
  loadAndRegisterSheet(uri: MozURI, type: number): void;
}
interface PrefBranch {
  getBoolPref(name: string, fallback?: boolean): boolean;
  setBoolPref(name: string, value: boolean): void;
}
interface PrefsWithBranches {
  getBranch(root: string): PrefBranch;
  getDefaultBranch(root: string): PrefBranch;
}
interface StatusbarWindow extends Window {
  gBrowser: TabBrowser;
  CustomizableUI?: {
    registerArea(id: string, props: object): void;
    registerToolbarNode(node: Element): void;
  };
  setToolbarVisibility?(toolbar: Element | null, visible: boolean): void;
  DownloadsIndicatorView?: { onCommand(e: Event): void };
  gTabsPanel?: { showAllTabsPanel(e: Event, id: string): void };
  gUnifiedExtensions?: { togglePanel(e: Event): void };
  gSync?: { toggleAccountPanel(button: Element, e: Event): void };
}
type XULDocument = Document & { createXULElement(tag: string): Element };

const DELEGATED = "#downloads-button, #alltabs-button, #unified-extensions-button, #fxa-toolbar-menu-button";

function delegate(win: StatusbarWindow, event: MouseEvent): void {
  if (event.button !== 0) return;
  const target = event.target as Element | null;
  if (!target || target.closest("menupopup")) return;
  const button = target.closest(DELEGATED);
  if (!button) return;
  try {
    switch (button.id) {
      case "downloads-button":
        win.DownloadsIndicatorView?.onCommand(event);
        break;
      case "alltabs-button":
        win.gTabsPanel?.showAllTabsPanel(event, "alltabs-button");
        break;
      case "unified-extensions-button":
        win.gUnifiedExtensions?.togglePanel(event);
        break;
      case "fxa-toolbar-menu-button":
        win.gSync?.toggleAccountPanel(button, event);
        break;
    }
  } catch (e) {
    console.error(`addonbar delegation failed for #${button.id}`, e);
  }
}

export const statusbar: Feature = {
  name: "statusbar",
  init(window) {
    const win = window as StatusbarWindow;
    const doc = win.document as XULDocument;
    const prefs = Services.prefs as unknown as PrefsWithBranches;

    // The theme's blank-tab workaround.
    try {
      const b = win.gBrowser.selectedBrowser as unknown as Element | null;
      if (b?.getAttribute("blank")) b.removeAttribute("blank");
    } catch {
      /* ignore */
    }
    try {
      prefs.getDefaultBranch("browser.addonbar.").setBoolPref("enabled", true);
    } catch {
      /* ignore */
    }

    const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService<StyleSheetService>(
      Ci.nsIStyleSheetService,
    );
    const uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(CSS));
    if (!sss.sheetRegistered(uri, sss.AGENT_SHEET)) sss.loadAndRegisterSheet(uri, sss.AGENT_SHEET);

    if (doc.getElementById(BAR_ID)) return;
    let timer = 0;
    try {
      const bar = doc.createXULElement("toolbar");
      const attrs: Record<string, string> = {
        id: BAR_ID,
        collapsed: "false",
        toolbarname: LABEL,
        defaultset: "spring,spring",
        customizable: "true",
        mode: "icons",
        iconsize: "small",
        context: "toolbar-context-menu",
        lockiconsize: "true",
        class: "toolbar-primary chromeclass-toolbar browser-toolbar customization-target",
      };
      for (const [k, v] of Object.entries(attrs)) bar.setAttribute(k, v);
      doc.getElementById("browser")?.parentNode?.appendChild(bar);
      const statuspanel = doc.querySelector("#statuspanel");
      if (statuspanel) bar.insertBefore(statuspanel, bar.firstChild);

      const CUI = win.CustomizableUI;
      if (CUI) {
        CUI.registerArea(BAR_ID, { legacy: true });
        // The theme registers again after 2 s to cover CustomizableUI init timing.
        timer = win.setTimeout(() => {
          try {
            CUI.registerArea(BAR_ID, { legacy: true });
          } catch {
            /* ignore */
          }
        }, 2000);
        CUI.registerToolbarNode(bar);
      }

      bar.addEventListener("mousedown", (e) => delegate(win, e as MouseEvent));

      try {
        win.setToolbarVisibility?.(bar, prefs.getBranch("browser.addonbar.").getBoolPref("enabled"));
      } catch {
        /* ignore */
      }
    } catch (e) {
      console.error("[pyrefox] statusbar init failed:", e);
    }

    win.addEventListener("unload", () => win.clearTimeout(timer), { once: true });
  },
};
