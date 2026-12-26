// Workspace pill in the collapsed vertical sidebar. Shows the current workspace
// above "More Tools"; clicking opens a popup listing workspaces (same pattern as
// the More Tools overflow). Ported/adapted for Pyrefox's sidebar-main shadow DOM.
//
// The original aph UI was a bottom dock (not ported). This is intentionally
// small: one button, one anchored panel, five rows.
import type { WorkspaceController } from "./controller";
import { WORKSPACE_IDS, isValidId, type WorkspaceId } from "./api";

const STYLE_ID = "pyrefox-workspace-pill-style";
const PILL_ID = "pyrefox-workspace-pill";
const PANEL_ID = "pyrefox-workspace-panel";

const GROUP_ID = "pyrefox-workspace-group";

const PILL_CSS = `
  #${GROUP_ID} {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex-shrink: 0;
    min-height: 0;
    min-width: 0;
    max-width: 100%;
  }
  #${PILL_ID} {
    display: inline-block;
  }
  /* Match the square icon buttons in the sidebar. The theme styles the glass
     pane through .actions-list > moz-button::part(button); we only force the
     square geometry so the digit label never widens the vertical tab bar. */
  #${PILL_ID}::part(button) {
    width: var(--button-size-icon, var(--tab-min-height, 36px)) !important;
    height: var(--button-size-icon, var(--tab-min-height, 36px)) !important;
    padding: 0 !important;
    gap: 0 !important;
    justify-content: center !important;
    align-items: center !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    line-height: 1 !important;
    color: var(--toolbarbutton-icon-fill, currentColor) !important;
  }
  #${PANEL_ID} {
    position: fixed;
    z-index: 1000;
    min-width: 180px;
    max-width: 260px;
    padding: 6px;
    border: 1px solid var(--sidebar-border-color, var(--arrowpanel-border-color, rgba(0,0,0,.2)));
    border-radius: var(--border-radius-medium, 8px);
    background: var(--arrowpanel-background, var(--toolbox-bgcolor, Field));
    color: var(--arrowpanel-color, FieldText);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
  }
  #${PANEL_ID}[hidden] {
    display: none !important;
  }
  .pyrefox-ws-row {
    appearance: none;
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 28px;
    padding: 4px 8px;
    border: none;
    border-radius: var(--border-radius-small, 4px);
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 12px;
    text-align: start;
    cursor: pointer;
  }
  .pyrefox-ws-row:hover {
    background: var(--toolbarbutton-hover-background, color-mix(in srgb, currentColor 10%, transparent));
  }
  .pyrefox-ws-row:hover:active {
    background: var(--toolbarbutton-active-background, color-mix(in srgb, currentColor 16%, transparent));
  }
  .pyrefox-ws-row:focus-visible {
    outline: 2px solid var(--in-content-focus-outline-color, AccentColor);
    outline-offset: -1px;
  }
  .pyrefox-ws-row[aria-checked="true"] {
    font-weight: 600;
  }
  .pyrefox-ws-row-marker {
    flex: 0 0 1em;
    text-align: center;
    opacity: 0.9;
  }
  .pyrefox-ws-row-label {
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pyrefox-ws-row-count {
    flex: 0 0 auto;
    min-width: 1.2em;
    font-size: 11px;
    opacity: 0.7;
    text-align: end;
  }
`;

interface SidebarMainHost extends HTMLElement {
  updateComplete?: Promise<unknown>;
}

interface MozButtonLike extends HTMLElement {
  label?: string;
  ariaLabel: string | null;
  ariaHasPopup: string | null;
  ariaExpanded: string | null;
  updateComplete?: Promise<unknown>;
}

export function installWorkspacePill(win: Window, ctl: WorkspaceController): () => void {
  const doc = win.document;
  let destroyed = false;
  let host: SidebarMainHost | null = null;
  let root: ShadowRoot | null = null;
  let pill: MozButtonLike | null = null;
  let group: HTMLDivElement | null = null;
  let panel: HTMLDivElement | null = null;
  let offChange: (() => void) | null = null;
  const timers: number[] = [];

  const q = <T extends Element>(sel: string): T | null =>
    (root?.querySelector(sel) as T | null) ?? null;

  const setExpanded = (open: boolean) => {
    if (!pill) return;
    pill.ariaExpanded = String(open);
  };

  const hidePanel = () => {
    if (!panel) return;
    panel.hidden = true;
    panel.inert = true;
    setExpanded(false);
  };

  const positionPanel = () => {
    if (!pill || !panel || panel.hidden) return;
    const anchor = pill.shadowRoot?.querySelector<HTMLElement>('[part="button"]') ?? pill;
    const r = anchor.getBoundingClientRect();
    panel.style.left = `${Math.round(r.right + 6)}px`;
    // Anchor above the button so it opens upward, clear of the More Tools button.
    const panelH = panel.getBoundingClientRect().height || 0;
    const top = Math.round(r.bottom - panelH);
    const maxTop = win.innerHeight - panelH - 8;
    panel.style.top = `${Math.max(8, Math.min(top, maxTop))}px`;
  };

  const render = () => {
    if (!pill || !panel) return;
    const current = ctl.state.current;
    const description = ctl.state.describe(current);
    // A single digit keeps the pill square in the collapsed rail; the full
    // name stays in the tooltip, accessible label and popup rows. Use the
    // button's label property so Lit renders it as button text, and clear any
    // slotted text to avoid a double label.
    pill.label = String(current);
    pill.textContent = "";
    pill.title = `Workspace: ${description}`;
    pill.ariaLabel = `Workspace: ${description}`;

    panel.replaceChildren();
    for (const id of WORKSPACE_IDS) {
      const row = doc.createElementNS("http://www.w3.org/1999/xhtml", "button") as HTMLButtonElement;
      row.className = "pyrefox-ws-row";
      row.type = "button";
      row.setAttribute("role", "menuitemradio");
      row.setAttribute("aria-checked", String(id === current));
      row.dataset.ws = id;

      const marker = doc.createElementNS("http://www.w3.org/1999/xhtml", "span") as HTMLSpanElement;
      marker.className = "pyrefox-ws-row-marker";
      marker.textContent = id === current ? "●" : "○";
      marker.setAttribute("aria-hidden", "true");

      const label = doc.createElementNS("http://www.w3.org/1999/xhtml", "span") as HTMLSpanElement;
      label.className = "pyrefox-ws-row-label";
      label.textContent = ctl.state.describe(id);

      const count = doc.createElementNS("http://www.w3.org/1999/xhtml", "span") as HTMLSpanElement;
      count.className = "pyrefox-ws-row-count";
      const n = ctl.state.tabCount(id);
      count.textContent = n > 0 ? String(n) : "";
      count.setAttribute("aria-hidden", "true");

      row.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        hidePanel();
        if (isValidId(id)) ctl.switchTo(id);
      });

      row.append(marker, label, count);
      panel.appendChild(row);
    }
    if (!panel.hidden) positionPanel();
  };

  const openPanel = () => {
    if (!panel) return;
    render();
    panel.hidden = false;
    panel.inert = false;
    setExpanded(true);
    positionPanel();
    // Focus the current row for keyboard use.
    const current = ctl.state.current;
    const active = panel.querySelector<HTMLElement>(`[data-ws="${current}"]`);
    (active ?? panel.querySelector<HTMLElement>(".pyrefox-ws-row"))?.focus();
  };

  const togglePanel = () => {
    if (!panel) return;
    if (panel.hidden) openPanel();
    else hidePanel();
  };

  const onDocMouseDown = (e: MouseEvent) => {
    if (!panel || panel.hidden) return;
    const t = e.target as Node | null;
    if (t && (panel.contains(t) || pill?.contains(t))) return;
    // A click inside the shadow root but outside our nodes.
    if (t && root?.contains(t)) {
      hidePanel();
    } else if (!root?.contains(t)) {
      // Click in the main document (e.g. content area) also closes it.
      hidePanel();
    }
  };

  const onDocKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && panel && !panel.hidden) {
      e.stopPropagation();
      hidePanel();
      pill?.focus();
    }
  };

  const mount = async () => {
    host = doc.querySelector<SidebarMainHost>("sidebar-main");
    if (!host) {
      if (!destroyed) timers.push(win.setTimeout(() => void mount(), 500));
      return;
    }
    try {
      await host.updateComplete;
    } catch {
      /* custom element not ready yet */
    }
    root = host.shadowRoot;
    if (!root) {
      if (!destroyed) timers.push(win.setTimeout(() => void mount(), 500));
      return;
    }

    if (!root.querySelector(`style[data-${STYLE_ID}]`)) {
      const style = doc.createElement("style");
      style.setAttribute(`data-${STYLE_ID}`, "");
      style.textContent = PILL_CSS;
      root.appendChild(style);
    }

    // Don't double-mount.
    if (root.querySelector(`#${PILL_ID}`)) {
      pill = root.querySelector<MozButtonLike>(`#${PILL_ID}`);
      group = root.querySelector<HTMLDivElement>(`#${GROUP_ID}`);
      panel = root.querySelector<HTMLDivElement>(`#${PANEL_ID}`);
      render();
      return;
    }

    const wrapper =
      q<HTMLElement>(".buttons-wrapper") ??
      q<HTMLElement>(".wrapper");
    const overflowGroup = q<HTMLElement>(".tools-and-extensions.overflow-button") ??
      q<HTMLElement>(".actions-list:last-of-type");

    group = doc.createElement("div");
    group.id = GROUP_ID;
    group.className = "actions-list";

    pill = doc.createElementNS("http://www.w3.org/1999/xhtml", "moz-button") as MozButtonLike;
    pill.id = PILL_ID;
    pill.setAttribute("type", "icon");
    pill.ariaHasPopup = "menu";
    pill.ariaExpanded = "false";
    pill.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePanel();
    });

    panel = doc.createElementNS("http://www.w3.org/1999/xhtml", "div") as HTMLDivElement;
    panel.id = PANEL_ID;
    panel.setAttribute("role", "menu");
    panel.hidden = true;
    panel.inert = true;
    panel.addEventListener("keydown", (e) => {
      // Simple roving focus.
      const rows = Array.from(panel!.querySelectorAll<HTMLElement>(".pyrefox-ws-row"));
      const idx = rows.indexOf(root!.activeElement as HTMLElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        rows[(idx + 1) % rows.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        rows[(idx - 1 + rows.length) % rows.length]?.focus();
      }
    });

    group.appendChild(pill);
    // Place the pill group above the More Tools overflow group. Hanging the
    // moz-button off an .actions-list wrapper gives it the same theme glass
    // styling as every other launcher button, and avoiding the
    // .tools-and-extensions class keeps sidebar-main-overflow from hiding it.
    if (overflowGroup?.parentNode) {
      overflowGroup.parentNode.insertBefore(group, overflowGroup);
    } else if (wrapper) {
      wrapper.appendChild(group);
    } else {
      root.appendChild(group);
    }
    root.appendChild(panel);

    // Outside-click handler. Use capture on the window and also listen inside
    // the shadow root (events from shadow don't always look the same at doc).
    win.addEventListener("mousedown", onDocMouseDown, true);
    root.addEventListener("mousedown", onDocMouseDown as unknown as EventListener, true);
    win.addEventListener("keydown", onDocKeyDown, true);
    win.addEventListener("resize", positionPanel);

    offChange = ctl.state.onChange(() => render());
    render();
  };

  void mount();

  return () => {
    destroyed = true;
    for (const t of timers) win.clearTimeout(t);
    offChange?.();
    win.removeEventListener("mousedown", onDocMouseDown, true);
    root?.removeEventListener("mousedown", onDocMouseDown as unknown as EventListener, true);
    win.removeEventListener("keydown", onDocKeyDown, true);
    win.removeEventListener("resize", positionPanel);
    panel?.remove();
    group?.remove();
    pill?.remove();
    root?.querySelector(`style[data-${STYLE_ID}]`)?.remove();
  };
}
