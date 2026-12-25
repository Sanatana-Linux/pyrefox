// "Move Tab to Workspace" tab context-menu submenu. Port of the relevant part
// of aph-browser/aph's branding/src/workspaces/62-move-menu.js (MPL-2.0).
//
// Changes from the original: no group-specific submenu, no cross-window move,
// no unload action. Five workspaces, one submenu, one clear target rule.
import { WORKSPACE_IDS, isValidId, type WorkspaceId } from "./api";
import type { WorkspaceController } from "./controller";

const MENU_ID = "pyrefox-move-tab-menu";
const POPUP_ID = "pyrefox-move-tab-popup";

type XulEl = Element & {
  hidden?: boolean;
  appendChild<T extends Node>(n: T): T;
  remove(): void;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
  addEventListener(type: string, cb: EventListener): void;
  removeEventListener(type: string, cb: EventListener): void;
};

interface MenuWindow extends Window {
  gBrowser?: {
    selectedTab?: (MozTab & { closing?: boolean }) | null;
    selectedTabs?: Array<MozTab & { closing?: boolean }>;
    multiselectedTabs?: Array<MozTab & { closing?: boolean }>;
    tabs?: Array<MozTab & { closing?: boolean }>;
  };
}

function createXul(doc: Document, tag: string): XulEl {
  return (doc as Document & { createXULElement(name: string): XulEl }).createXULElement(tag);
}

function clickedTab(doc: Document, e: Event): (MozTab & { closing?: boolean }) | null {
  try {
    const target = e.target as XulEl & { triggerNode?: Node };
    const node =
      target.triggerNode ??
      (doc as Document & { popupNode?: Node }).popupNode ??
      null;
    if (node) {
      const el = node as Element & { closest?(s: string): Element | null; tab?: MozTab & { closing?: boolean } };
      const direct = el.closest?.("tab") as (MozTab & { closing?: boolean } & Element) | null;
      if (direct) return direct;
      // Tab group label right-click: fall back to the active tab.
    }
  } catch {
    /* ignore */
  }
  const win = doc.defaultView as MenuWindow | null;
  return win?.gBrowser?.selectedTab ?? null;
}

function moveTargets(win: MenuWindow, clicked: MozTab & { closing?: boolean }): Array<MozTab & { closing?: boolean }> {
  const gb = win.gBrowser;
  if (!gb) return [clicked];
  const selection = (gb.selectedTabs ?? gb.multiselectedTabs ?? []).filter((t) => !t.closing);
  if (selection.length > 1 && selection.includes(clicked)) return selection;
  return [clicked];
}

export function installMoveMenu(win: Window, ctl: WorkspaceController): () => void {
  const doc = win.document;
  let menu: XulEl | null = null;
  let popup: XulEl | null = null;

  const removeMenu = () => {
    menu?.remove();
    menu = null;
    popup = null;
  };

  const ensureMenu = (tabContextMenu: XulEl): XulEl | null => {
    if (menu?.isConnected) return menu;
    removeMenu();

    menu = createXul(doc, "menu");
    menu.id = MENU_ID;
    menu.setAttribute("label", "Move Tab to Workspace");

    popup = createXul(doc, "menupopup");
    popup.id = POPUP_ID;

    for (const id of WORKSPACE_IDS) {
      const item = createXul(doc, "menuitem");
      item.id = `pyrefox-move-tab-${id}`;
      item.setAttribute("data-ws", id);
      item.addEventListener("command", () => {
        const tab = (menu as XulEl & { _pyrefoxTarget?: (MozTab & { closing?: boolean }) | null })._pyrefoxTarget;
        if (!tab) return;
        const targets = moveTargets(win as MenuWindow, tab);
        for (const t of targets) ctl.sendTabTo(t, id as WorkspaceId);
      });
      popup.appendChild(item);
    }

    menu.appendChild(popup);

    // Insert near other tab-move items when present, otherwise append.
    const anchor =
      doc.getElementById("context_moveTabToNewWindow") ??
      doc.getElementById("context_closeTab");
    if (anchor?.parentNode) anchor.parentNode.insertBefore(menu, anchor.nextSibling);
    else tabContextMenu.appendChild(menu);

    return menu;
  };

  const onPopupShowing = (e: Event) => {
    const tabContextMenu = e.currentTarget as XulEl | null;
    if (!tabContextMenu || e.target !== tabContextMenu) return; // ignore nested popups
    const clicked = clickedTab(doc, e);
    const m = ensureMenu(tabContextMenu);
    if (!m || !popup) return;

    if (!clicked || clicked.closing) {
      m.hidden = true;
      return;
    }
    m.hidden = false;
    (m as XulEl & { _pyrefoxTarget?: (MozTab & { closing?: boolean }) | null })._pyrefoxTarget = clicked;

    const current = ctl.state.current;
    const targets = moveTargets(win as MenuWindow, clicked);
    const label = targets.length > 1 ? `Move ${targets.length} Tabs to Workspace` : "Move Tab to Workspace";
    m.setAttribute("label", label);

    for (const item of Array.from(popup.children) as unknown as XulEl[]) {
      const id = item.getAttribute("data-ws") ?? "";
      const name = isValidId(id) ? ctl.state.describe(id) : `Workspace ${id}`;
      item.setAttribute("label", name);
      if (id === current) item.setAttribute("disabled", "true");
      else item.removeAttribute("disabled");
    }
  };

  const tabContextMenu = doc.getElementById("tabContextMenu") as XulEl | null;
  tabContextMenu?.addEventListener("popupshowing", onPopupShowing as EventListener);

  return () => {
    tabContextMenu?.removeEventListener("popupshowing", onPopupShowing as EventListener);
    removeMenu();
  };
}
