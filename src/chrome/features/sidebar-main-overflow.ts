// Port of the theme's JS/sidebarMainOverflow.uc.mjs. Keeps the vertical-tab
// launcher collapsed and routes the hidden tools through the overflow chevron
// menu. Injects its CSS into <sidebar-main>'s shadow root.
import type { Feature } from "../feature";

const CSS = `
  #sidebar-tools-and-extensions-splitter {
    display: none !important;
    background-image: none !important;
    border: none !important;
    box-shadow: none !important;
  }
  .tools-and-extensions:not(.overflow-button) {
    display: none !important;
  }
  .tools-and-extensions.overflow-button {
    display: block !important;
    background: none !important;
  }
  .buttons-wrapper {
    background: transparent !important;
  }
  .more-tools-button {
    -moz-appearance: none !important;
    background: transparent !important;
  }
  .more-tools-button:hover {
    --glass-control: var(--glass-state) !important;
    --glass-edge: var(--glass-state-edge) !important;
    --glass-control-rim: var(--glass-state-rim) !important;
  }
`;

interface LauncherAction {
  view?: string;
}
interface SidebarMain extends HTMLElement {
  createCopyButton?(view: string): Element | null;
  shouldShowOverflowButton?: boolean;
  requestUpdate(): void;
  getLauncherActions(): LauncherAction[];
  getEntrypointValues(action: LauncherAction): unknown;
  updateComplete?: Promise<unknown>;
}
interface ControllerT {
  sidebarVerticalTabsEnabled?: boolean;
  _state?: { launcherExpanded: boolean } | null;
  promiseInitialized?: Promise<unknown>;
}
interface OverflowWindow extends Window {
  SidebarController?: ControllerT;
}

const ITEM_EVENTS = ["SidebarItemAdded", "SidebarItemChanged", "SidebarItemRemoved"];

export const sidebarMainOverflow: Feature = {
  name: "sidebarMainOverflow",
  init(window) {
    const win = window as OverflowWindow;
    const doc = win.document;
    let observer: MutationObserver | null = null;
    let collapsing = false;
    let attempts = 0;
    let resync: (() => Promise<void>) | null = null;
    let onCustomize: (() => void) | null = null;
    const timers: number[] = [];

    const forceCollapsed = () => {
      const c = win.SidebarController;
      if (!c?.sidebarVerticalTabsEnabled || !c._state?.launcherExpanded) return;
      collapsing = true;
      c._state.launcherExpanded = false;
      queueMicrotask(() => {
        collapsing = false;
      });
    };

    const syncOverflowMenu = (host: SidebarMain) => {
      if (typeof host.createCopyButton !== "function") return;
      host.shouldShowOverflowButton = true;
      host.requestUpdate();
      const list = doc.getElementById("tools-overflow-list");
      if (!list) return;
      const views: string[] = [];
      for (const action of host.getLauncherActions()) {
        if (!action?.view || !host.getEntrypointValues(action)) continue;
        views.push(action.view);
        if (!list.querySelector(`[view="${action.view}"]`)) {
          const copy = host.createCopyButton(action.view);
          if (copy) list.appendChild(copy);
        }
      }
      for (const child of [...list.children]) {
        if (!views.includes(child.getAttribute("view") ?? "")) child.remove();
      }
    };

    const start = async () => {
      const c = win.SidebarController;
      const host = doc.querySelector<SidebarMain>("sidebar-main");
      if (!c?.sidebarVerticalTabsEnabled || !c._state || !host) {
        if (attempts++ < 40) timers.push(win.setTimeout(start, 500));
        return;
      }
      try {
        await c.promiseInitialized;
      } catch (e) {
        console.error("sidebar overflow initialization failed", e);
      }
      const root = host.shadowRoot;
      if (!root) {
        if (attempts++ < 40) timers.push(win.setTimeout(start, 500));
        return;
      }
      if (!root.querySelector("style[data-uc-sidebar-main-overflow]")) {
        const style = doc.createElement("style");
        style.dataset.ucSidebarMainOverflow = "";
        style.textContent = CSS;
        root.appendChild(style);
      }
      observer = new MutationObserver(() => {
        if (!collapsing && host.hasAttribute("expanded")) forceCollapsed();
      });
      observer.observe(host, { attributes: true, attributeFilter: ["expanded"] });
      forceCollapsed();
      syncOverflowMenu(host);
      // Session restore can re-expand the launcher after the controller resolves.
      timers.push(win.setTimeout(forceCollapsed, 1500), win.setTimeout(forceCollapsed, 4000));
      resync = async () => {
        try {
          await host.updateComplete;
        } catch {
          /* ignore */
        }
        forceCollapsed();
        syncOverflowMenu(host);
      };
      for (const ev of ITEM_EVENTS) win.addEventListener(ev, resync);
      // Customize mode re-expands the launcher; keep it collapsed like #sb2-main.
      // The engine can expand it without the usual launcherExpanded guard being
      // set first, so collapse unconditionally here (and once more after a tick).
      onCustomize = () => {
        const c2 = win.SidebarController;
        if (c2?._state && c2.sidebarVerticalTabsEnabled) {
          collapsing = true;
          c2._state.launcherExpanded = false;
          queueMicrotask(() => {
            collapsing = false;
          });
        }
        timers.push(win.setTimeout(forceCollapsed, 300));
      };
      win.addEventListener("customizationstarting", onCustomize);
      win.addEventListener("aftercustomization", onCustomize);
    };
    void start();

    win.addEventListener(
      "unload",
      () => {
        for (const t of timers) win.clearTimeout(t);
        observer?.disconnect();
        if (resync) for (const ev of ITEM_EVENTS) win.removeEventListener(ev, resync);
        if (onCustomize) {
          win.removeEventListener("customizationstarting", onCustomize);
          win.removeEventListener("aftercustomization", onCustomize);
        }
      },
      { once: true },
    );
  },
};
