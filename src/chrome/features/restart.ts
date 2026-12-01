// Port of the theme's JS/restart_button.uc.js and JS/restart_item_in_menu.uc.js.
// Adds a Restart toolbar button (left-click: restart, middle-click: restart and
// clear caches) and Restart items in the File menu and the app menu.
//
// Two changes from the theme:
// - The theme's menu items restarted twice on a left click, because both their
//   click and command handlers fired. Here command handles the normal restart
//   and click handles only the middle button.
// - The theme's menuicon/appmenuicon options were hard-coded to false, so their
//   CSS never applied. They are dropped.
import type { Feature } from "../feature";

const LABEL = "Restart";
const WIDGET_ID = "uc-restart";
const ICON = "chrome://global/skin/icons/reload.svg";
const BUTTON_CSS = `#${WIDGET_ID} .toolbarbutton-icon { list-style-image: url("${ICON}"); transform: scaleX(-1); fill: red; }`;

interface PRBool {
  data: boolean;
}
interface StyleSheetService {
  AGENT_SHEET: number;
  sheetRegistered(uri: MozURI, type: number): boolean;
  loadAndRegisterSheet(uri: MozURI, type: number): void;
}
interface CustomizableUIT {
  AREA_NAVBAR: string;
  PROVIDER_API: string;
  createWidget(spec: object): unknown;
  getWidget(id: string): { provider: string } | null;
}
interface RestartWindow extends Window {
  CustomizableUI: CustomizableUIT;
}
type XULDocument = Document & { createXULElement(tag: string): Element };

function restartApp(clearCaches: boolean): void {
  if (clearCaches) Services.appinfo.invalidateCachesOnRestart();
  const cancel = Cc["@mozilla.org/supports-PRBool;1"].createInstance<PRBool>(Ci.nsISupportsPRBool);
  Services.obs.notifyObservers(cancel, "quit-application-requested", "restart");
  if (cancel.data) return;
  Services.startup.quit(Services.startup.eRestart | Services.startup.eAttemptQuit);
}

/** The widget and its sheet are app-wide; the first window creates them. */
function createButton(win: RestartWindow): void {
  const CUI = win.CustomizableUI;
  // Vaporfox: createWidget does not throw on a duplicate id; it logs
  // "unable to normalize widget" and returns undefined. Every browser.xhtml
  // window (including the hidden web-panels window) runs this, so check first.
  if (CUI.getWidget(WIDGET_ID)?.provider !== CUI.PROVIDER_API) {
    try {
      CUI.createWidget({
        id: WIDGET_ID,
        defaultArea: CUI.AREA_NAVBAR,
        removable: true,
        label: LABEL,
        tooltiptext: LABEL,
        onClick: (e: MouseEvent) => {
          if (e.button === 0) restartApp(false);
          else if (e.button === 1) restartApp(true);
        },
      });
    } catch {
      /* another window already created it */
    }
  }
  const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService<StyleSheetService>(
    Ci.nsIStyleSheetService,
  );
  const uri = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(BUTTON_CSS));
  if (!sss.sheetRegistered(uri, sss.AGENT_SHEET)) sss.loadAndRegisterSheet(uri, sss.AGENT_SHEET);
}

export const restart: Feature = {
  name: "restart",
  init(window) {
    const win = window as RestartWindow;
    const doc = win.document as XULDocument;
    createButton(win);

    const onClick = (e: Event) => {
      if ((e as MouseEvent).button === 1) restartApp(true);
    };
    const onCommand = () => restartApp(false);
    const make = (tag: string, id: string, cls?: string) => {
      const el = doc.createXULElement(tag);
      el.id = id;
      el.setAttribute("label", LABEL);
      el.setAttribute("accesskey", "R");
      if (cls) el.setAttribute("class", cls);
      el.addEventListener("click", onClick);
      el.addEventListener("command", onCommand);
      return el;
    };

    const fileItem = make("menuitem", "fileMenu-restart-item");
    fileItem.setAttribute("acceltext", "R");
    const quit = doc.getElementById("menu_FileQuitItem");
    if (quit && quit.previousElementSibling?.id !== fileItem.id) quit.before(fileItem);

    const appItem = make("toolbarbutton", "appMenu-restart-button", "subviewbutton");
    appItem.setAttribute("shortcut", "Alt+R");
    // The app menu view is built lazily, so insert the item whenever the menu opens.
    const placeAppItem = () => {
      if (!doc.getElementById(appItem.id)) doc.getElementById("appMenu-quit-button2")?.before(appItem);
    };
    const observer = new MutationObserver(placeAppItem);
    const menuButton = doc.getElementById("PanelUI-menu-button");
    if (menuButton) observer.observe(menuButton, { attributes: true, attributeFilter: ["open"] });

    win.addEventListener(
      "unload",
      () => {
        observer.disconnect();
        fileItem.remove();
        appItem.remove();
      },
      { once: true },
    );
  },
};
