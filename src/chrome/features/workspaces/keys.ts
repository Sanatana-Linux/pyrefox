// Keyboard shortcuts for workspaces. Port of the relevant parts of
// aph-browser/aph's branding/src/workspaces/70-temp-keys.js (MPL-2.0).
//
// Changes from the original: no tab-MRU walker, no split view, no star/pin
// parking, no autohide toggle. Only the workspace shortcuts that exist in the
// port's scope: switch, cycle, send, temp tab, and bound Ctrl+T.
import { isValidId, WORKSPACE_IDS, type WorkspaceId } from "./api";
import type { WorkspaceController } from "./controller";

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as Element | null;
  if (!el) return false;
  const tag = (el.localName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if ((el as HTMLElement).isContentEditable) return true;
  return !!el.closest?.("input,textarea,select,[contenteditable]");
}

function paletteOwnsDigit(doc: Document): boolean {
  // The command palette uses Alt+1..9 for row quick-pick while open.
  const overlay = doc.getElementById("pyrefox-palette-overlay");
  return !!overlay && !overlay.hidden;
}

function digitFromCode(code: string): WorkspaceId | null {
  const m = /^(?:Digit|Numpad)([1-5])$/.exec(code);
  return m && isValidId(m[1]) ? m[1] : null;
}

export function installWorkspaceKeys(
  win: Window,
  ctl: WorkspaceController,
): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    try {
      if (typeof e.getModifierState === "function" && e.getModifierState("AltGraph")) return;
    } catch {
      /* no modifier state */
    }

    const mod = e.ctrlKey || e.metaKey;

    // Ctrl+T: open in the workspace's bound container when one is set.
    // Unbound workspaces fall through to stock Firefox behavior.
    if (mod && !e.altKey && !e.shiftKey && e.code === "KeyT") {
      const bound = ctl.state.getContainer(ctl.state.current);
      if (bound > 0) {
        e.preventDefault();
        e.stopPropagation();
        ctl.openBoundTab("about:newtab", ctl.state.current);
      }
      return;
    }

    // Ctrl+Alt+T: disposable temp container tab.
    if (mod && e.altKey && !e.shiftKey && e.code === "KeyT") {
      e.preventDefault();
      e.stopPropagation();
      ctl.openTempTab("about:newtab");
      return;
    }

    if (e.repeat) return;
    if (!e.altKey || mod && !e.ctrlKey) {
      // fall through to the Ctrl+Alt+digit branch below
    }

    // Alt+Shift+ArrowLeft/Right cycle workspaces (outside editable text).
    if (e.altKey && !e.ctrlKey && e.shiftKey && !isEditableTarget(e.target)) {
      if (e.code === "ArrowRight" || e.code === "BracketRight") {
        e.preventDefault();
        e.stopPropagation();
        ctl.cycle(1);
        return;
      }
      if (e.code === "ArrowLeft" || e.code === "BracketLeft") {
        e.preventDefault();
        e.stopPropagation();
        ctl.cycle(-1);
        return;
      }
    }

    const digit = digitFromCode(e.code);
    if (!digit) return;

    // Ctrl+Alt+digit sends the active tab to that workspace.
    if (e.ctrlKey && e.altKey && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      const tab = ctl.gBrowser.selectedTab;
      if (tab) ctl.sendTabTo(tab, digit);
      return;
    }

    // Alt+digit (no Ctrl) switches workspace. Yield to the palette when open.
    if (e.altKey && !e.ctrlKey && !e.shiftKey) {
      if (paletteOwnsDigit(win.document)) return;
      e.preventDefault();
      e.stopPropagation();
      ctl.switchTo(digit);
    }
  };

  // Also wrap BrowserOpenTab so the "+" button / menu items respect bindings.
  // This is the narrow equivalent of aph's initBoundNewTab(), but only for the
  // cases where a container is actually bound.
  const w = win as Window & { BrowserOpenTab?: (...args: unknown[]) => unknown; __pyrefoxWsOpenWrapped?: boolean };
  const origOpen = typeof w.BrowserOpenTab === "function" ? w.BrowserOpenTab.bind(w) : null;
  const wrappedOpen = (...args: unknown[]): unknown => {
    const bound = ctl.state.getContainer(ctl.state.current);
    if (bound <= 0) {
      return origOpen ? origOpen(...args) : undefined;
    }
    // Mirror aph: accept a string URL or an object with .url, else new tab.
    let url = "about:newtab";
    const first = args[0];
    if (typeof first === "string") url = first;
    else if (first && typeof first === "object" && typeof (first as { url?: unknown }).url === "string") {
      url = (first as { url: string }).url;
    }
    return ctl.openBoundTab(url, ctl.state.current);
  };

  if (origOpen && !w.__pyrefoxWsOpenWrapped) {
    w.BrowserOpenTab = wrappedOpen;
    w.__pyrefoxWsOpenWrapped = true;
  }

  win.addEventListener("keydown", onKey, true);
  return () => {
    win.removeEventListener("keydown", onKey, true);
    if (w.__pyrefoxWsOpenWrapped && w.BrowserOpenTab === wrappedOpen) {
      w.BrowserOpenTab = origOpen ?? undefined;
      w.__pyrefoxWsOpenWrapped = false;
    }
  };
}

// Re-export for tests / callers that need the id list.
export const SWITCHABLE_IDS = WORKSPACE_IDS;
