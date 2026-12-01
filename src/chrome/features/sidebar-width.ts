// Port of the theme's JS/sidebarWidth.uc.js (aminought). Saves a width per
// sidebar panel in the sidebar.widths pref and restores it when that panel is
// shown again. SidebarController.sidebars and _box appear only after delayed
// startup, so this polls for them, as the theme does.
import type { Feature } from "../feature";

const PREF = "sidebar.widths";

interface SidebarControllerT {
  sidebars?: Map<string, unknown>;
  _box?: HTMLElement | null;
}
type ReadyController = SidebarControllerT & { sidebars: Map<string, unknown>; _box: HTMLElement };
interface SidebarWindow extends Window {
  SidebarController?: SidebarControllerT;
  sidebarWidth?: unknown;
}

export const sidebarWidth: Feature = {
  name: "sidebarWidth",
  init(window) {
    const win = window as SidebarWindow;
    let box: HTMLElement | null = null;
    let widths: Record<string, string> = {};
    let frame = 0;

    const command = () => box?.getAttribute("sidebarcommand") ?? "";
    const onResize = () => {
      if (!box) return;
      const cmd = command();
      const width = box.style.width;
      if (cmd in widths && widths[cmd] === width) return;
      widths[cmd] = width;
      Services.prefs.setStringPref(PREF, JSON.stringify(widths));
    };
    const onShown = () => {
      const w = widths[command()];
      if (box && w !== undefined) box.style.width = w;
    };

    const start = (controller: ReadyController) => {
      box = controller._box;
      try {
        widths = JSON.parse(Services.prefs.getStringPref(PREF));
      } catch {
        widths = Object.fromEntries([...controller.sidebars.keys()].map((k) => [k, box!.style.width]));
      }
      box.addEventListener("resize", onResize);
      win.addEventListener("SidebarShown", onShown);
      win.sidebarWidth = { widths };
    };
    const poll = () => {
      const c = win.SidebarController;
      if (win.document.querySelector("#browser") && c?.sidebars instanceof Map && c._box) {
        start(c as ReadyController);
      } else {
        frame = win.requestAnimationFrame(poll);
      }
    };
    poll();

    win.addEventListener(
      "unload",
      () => {
        win.cancelAnimationFrame(frame);
        box?.removeEventListener("resize", onResize);
        win.removeEventListener("SidebarShown", onShown);
      },
      { once: true },
    );
  },
};
