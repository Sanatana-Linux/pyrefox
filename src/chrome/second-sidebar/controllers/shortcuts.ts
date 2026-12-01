import { BrowserElements } from "../browser_elements";
import { SidebarControllers } from "../sidebar_controllers";
import { getLayoutIndependentKey } from "../utils/keyboard";
import type { Controllers } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;

export class Shortcuts {
  enabled: boolean;

  constructor() {
    this.enabled = true;
    this.#setupListeners();
  }

  #setupListeners() {
    BrowserElements.root.addEventListener("keypress", (event: KeyboardEvent) => {
      if (!this.enabled) return;
      if (this.trySidebarWidgetShortcut(event)) return;
      if (this.tryLastWebPanelShortcut(event)) return;
      this.tryWebPanelShortcuts(event);
    });
  }

  tryLastWebPanelShortcut(event: KeyboardEvent): boolean {
    const shortcut = controllers().sidebarController.lastWebPanelShortcut;
    if (shortcut.length === 0) return false;

    if (this.isShortcutPressed(shortcut, event)) {
      event.preventDefault();
      controllers().webPanelsController.switchLastWebPanel();
      return true;
    }
    return false;
  }

  enable(): void {
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  trySidebarWidgetShortcut(event: KeyboardEvent): boolean {
    const shortcut = controllers().sidebarController.sidebarWidgetShortcut;
    if (shortcut.length === 0) return false;

    if (this.isShortcutPressed(shortcut, event)) {
      event.preventDefault();
      controllers().sidebarMainCollapser.onSidebarCollapseButtonClick();
      return true;
    }
    return false;
  }

  tryWebPanelShortcuts(event: KeyboardEvent): boolean {
    const webPanelControllers = controllers().webPanelsController.getAll();
    for (const webPanelController of webPanelControllers) {
      const shortcut = webPanelController.getShortcut();
      if (shortcut.length === 0) continue;

      if (this.isShortcutPressed(shortcut, event)) {
        event.preventDefault();
        webPanelController.switchWebPanel();
        return true;
      }
    }
    return false;
  }

  isSidebarWidgetShortcutBusy(
    shortcut: string,
    event: KeyboardEvent | null = null,
  ): boolean {
    const webPanelControllers = controllers().webPanelsController.getAll();
    return (
      webPanelControllers.some((webPanelController) =>
        this.#isShortcutBusy(webPanelController.getShortcut(), shortcut, event),
      ) ||
      this.#isShortcutBusy(
        controllers().sidebarController.lastWebPanelShortcut,
        shortcut,
        event,
      )
    );
  }

  isLastWebPanelShortcutBusy(
    shortcut: string,
    event: KeyboardEvent | null = null,
  ): boolean {
    const webPanelControllers = controllers().webPanelsController.getAll();
    return (
      webPanelControllers.some((webPanelController) =>
        this.#isShortcutBusy(webPanelController.getShortcut(), shortcut, event),
      ) ||
      this.#isShortcutBusy(
        controllers().sidebarController.sidebarWidgetShortcut,
        shortcut,
        event,
      )
    );
  }

  isWebPanelShortcutBusy(
    uuid: string,
    shortcut: string,
    event: KeyboardEvent | null = null,
  ): boolean {
    const webPanelControllers = controllers().webPanelsController.getAll();
    return (
      webPanelControllers.some(
        (webPanelController) =>
          webPanelController.getUUID() !== uuid &&
          this.#isShortcutBusy(
            webPanelController.getShortcut(),
            shortcut,
            event,
          ),
      ) ||
      this.#isShortcutBusy(
        controllers().sidebarController.sidebarWidgetShortcut,
        shortcut,
        event,
      ) ||
      this.#isShortcutBusy(
        controllers().sidebarController.lastWebPanelShortcut,
        shortcut,
        event,
      )
    );
  }

  #isShortcutBusy(
    assignedShortcut: string,
    shortcut: string,
    event: KeyboardEvent | null,
  ): boolean {
    return (
      assignedShortcut === shortcut ||
      (event !== null && this.isShortcutPressed(assignedShortcut, event))
    );
  }

  isShortcutPressed(shortcut: string, event: KeyboardEvent): boolean {
    if (shortcut.length === 0) return false;
    const shortcutParts = this.getShortcutPartsFromShortcut(shortcut);
    const eventParts = this.getShortcutPartsFromEvent(event);
    const layoutDependentEventParts =
      this.#getLayoutDependentShortcutPartsFromEvent(event);
    return (
      this.isEqual(shortcutParts, eventParts) ||
      this.isEqual(shortcutParts, layoutDependentEventParts)
    );
  }

  getShortcutPartsFromEvent(event: KeyboardEvent): string[] {
    const parts: string[] = [];
    if (event.altKey) parts.push("Alt");
    if (event.ctrlKey) parts.push("Ctrl");
    if (event.metaKey) parts.push("Meta");
    if (event.shiftKey) parts.push("Shift");
    parts.push(getLayoutIndependentKey(event));
    return parts;
  }

  /** Keeps shortcuts saved with a layout-dependent key working in that layout. */
  #getLayoutDependentShortcutPartsFromEvent(event: KeyboardEvent): string[] {
    const parts = this.getShortcutPartsFromEvent(event);
    parts[parts.length - 1] = event.key.toUpperCase();
    return parts;
  }

  getShortcutPartsFromShortcut(shortcut: string): string[] {
    const parts = shortcut.split("+");
    // "+" is both the separator and a valid key label.
    const lastIndex = parts.length - 1;
    if (parts[lastIndex] === "" && parts[lastIndex - 1] === "") {
      parts.splice(-2, 2, "+");
    }
    return parts;
  }

  isEqual(lhs: string[], rhs: string[]): boolean {
    return JSON.stringify([...lhs].sort()) === JSON.stringify([...rhs].sort());
  }
}
