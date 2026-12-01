// Vaporfox: the theme fetched navigator-toolbox.js, pulled its functions out
// with a regex and imported them from a file in the profile. patches/0005
// exposes the same handlers as window.VaporfoxToolboxHandlers instead.
//
// The theme derived each event name by lowercasing the function name, which
// turned onDragAndDrop into "draganddrop", an event that never fires. The
// handlers here use the events upstream registers them for.
import { SidebarElements } from "../sidebar_elements";

interface ToolboxWindow extends Window {
  VaporfoxToolboxHandlers?: Record<string, unknown> | null;
}

// Upstream registers onKeyPress in the capture phase so it runs before
// browser-toolbarKeyNav.js (navigator-toolbox.js); #sb2-main does the same.
const EVENTS: [string, string[], AddEventListenerOptions?][] = [
  ["onPopupShowing", ["popupshowing"]],
  ["onCommand", ["command"]],
  ["onMouseDown", ["mousedown"]],
  ["onMouseUp", ["mouseup"]],
  ["onClick", ["click"]],
  ["onKeyPress", ["keypress"], { capture: true }],
  ["onDragAndDrop", ["dragenter", "dragover", "dragleave", "drop"]],
];

export class SidebarMainPatcher {
  static patch(): void {
    const handlers = (window as ToolboxWindow).VaporfoxToolboxHandlers;
    if (!handlers) {
      throw new Error(
        "[vaporfox] window.VaporfoxToolboxHandlers is missing; patches/0005 is not applied",
      );
    }
    // XULElement.addEventListener takes no options, so register on the raw
    // element to keep the capture flag.
    const sidebarMain = SidebarElements.sidebarMain.getXUL();
    for (const [name, events, options] of EVENTS) {
      const handler = handlers[name];
      if (typeof handler !== "function") {
        throw new Error(`[vaporfox] VaporfoxToolboxHandlers.${name} is missing`);
      }
      for (const event of events) {
        sidebarMain.addEventListener(event, handler as EventListener, options);
      }
    }
  }
}
