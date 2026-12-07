// Port of the theme's betterSplitViewSeparator.uc.js: drag the split-view
// divider with a guide line that snaps to thirds (text colour) and quarters
// (amber). The guide is removed on mouseup/blur and the resized pane keeps
// its inline flex/width, like the theme.
import type { Feature } from "../feature";

const SPLITTER = ".split-view-splitter";
const PANEL_PROPS = ["flex", "width", "min-width", "max-width"];
const LOCK_PX = 15;
const THIRDS = [1 / 3, 1 / 2, 2 / 3]; // existing points, shown in the text colour
const QUARTERS = [1 / 4, 3 / 4]; // new points, shown in amber
const MIN_PANE = 100;

interface SplitDragState {
  pane: HTMLElement;
  splitter: HTMLElement;
  guide: HTMLElement;
  containerLeft: number;
  containerWidth: number;
  width: number;
}

export const splitViewSeparator: Feature = {
  name: "splitViewSeparator",
  init(win) {
    const doc = win.document;
    let drag: SplitDragState | null = null;
    // Panes this feature resized, so only those get reset.
    const managedPanes = new Set<HTMLElement>();

    const isVisible = (splitter: HTMLElement | null): splitter is HTMLElement =>
      !!splitter && !splitter.hidden && splitter.getBoundingClientRect().width > 0;

    // The pane a splitter resizes (aria-controls, falling back to the previous sibling).
    const paneFor = (splitter: HTMLElement): HTMLElement | null => {
      const id = splitter.getAttribute("aria-controls");
      const byId = id ? doc.getElementById(id) : null;
      return (byId as HTMLElement | null) ?? (splitter.previousElementSibling as HTMLElement | null);
    };

    const cancelDrag = () => {
      if (!drag) return;
      drag.guide.remove();
      drag = null;
    };

    // Release a pane only when Firefox no longer treats it as part of a split. A split
    // that is merely off-screen (e.g. after switching to another tab) keeps its class.
    const releaseEndedPanes = () => {
      for (const pane of managedPanes) {
        const stillSplit = pane.isConnected && pane.classList.contains("split-view-panel");
        if (!stillSplit) {
          for (const prop of PANEL_PROPS) pane.style.removeProperty(prop);
          managedPanes.delete(pane);
        }
      }
      if (drag && !(drag.pane.isConnected && drag.pane.classList.contains("split-view-panel"))) {
        cancelDrag();
      }
    };

    // Runs on changes to the tab panels. Only touches panes this feature resized, and does nothing at all
    // while there are none (the common case) or no drag is running.
    const startWatching = () => {
      const panels = doc.getElementById("tabbrowser-tabpanels");
      if (!panels) return;
      const observer = new MutationObserver(() => {
        if (!managedPanes.size && !drag) return;
        releaseEndedPanes();
      });
      observer.observe(panels, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class"], // releaseEndedPanes only looks at isConnected and the split-view-panel class
      });
      releaseEndedPanes();
      win.addEventListener("unload", () => observer.disconnect(), { once: true });
    };

    const moveGuide = (clientX: number) => {
      if (!drag) return;
      const { guide, containerLeft, containerWidth } = drag;
      const width = Math.min(Math.max(clientX - containerLeft, MIN_PANE), containerWidth - MIN_PANE);
      const near = (points: number[]) =>
        points.some((f) => Math.abs(clientX - (containerLeft + containerWidth * f)) <= LOCK_PX);
      // Thirds take priority, then quarters, otherwise the normal accent colour.
      let color = "var(--uc-accent-base, AccentColor)";
      if (near(THIRDS)) color = "CanvasText";
      else if (near(QUARTERS)) color = "#e0a000";
      drag.width = width;
      guide.style.left = containerLeft + width + "px";
      guide.style.background = color;
    };

    const endDrag = () => {
      if (!drag) return;
      const { pane, splitter, width, guide, containerWidth } = drag;
      if (splitter.isConnected && isVisible(splitter)) {
        pane.style.setProperty("flex", `0 0 ${width}px`, "important");
        pane.style.setProperty("width", `${width}px`, "important");
        pane.style.removeProperty("min-width");
        pane.style.removeProperty("max-width");
        managedPanes.add(pane);
        splitter.setAttribute("aria-valuenow", String(Math.round(width)));
        splitter.setAttribute("aria-valuemax", String(Math.round(containerWidth - MIN_PANE)));
      }
      guide.remove();
      drag = null;
      win.dispatchEvent(new Event("resize"));
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as Element | null;
      const splitter = (target?.closest?.(SPLITTER) ?? null) as HTMLElement | null;
      if (!splitter || !isVisible(splitter)) return;
      const pane = paneFor(splitter);
      const container = splitter.parentElement;
      if (!pane || !container) {
        console.error("split-resize: pane or container not found", splitter.getAttribute("aria-controls"));
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const paneBox = pane.getBoundingClientRect();
      const containerBox = container.getBoundingClientRect();
      const guide = doc.createElement("div");
      guide.id = "split-resize-guide";
      guide.style.cssText =
        `position:fixed;top:${containerBox.top}px;height:${containerBox.height}px;` +
        "width:2px;background:var(--uc-accent-base, AccentColor);pointer-events:none;z-index:2147483647;";
      doc.documentElement.appendChild(guide);
      drag = {
        pane,
        splitter,
        guide,
        containerLeft: containerBox.left,
        containerWidth: containerBox.width,
        width: paneBox.width,
      };
      moveGuide(e.clientX);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!drag) return;
      if (e.buttons === 0) {
        endDrag();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      moveGuide(e.clientX);
    };

    const onMouseUp = (e: MouseEvent) => {
      if (!drag) return;
      e.preventDefault();
      e.stopPropagation();
      endDrag();
    };

    win.addEventListener("mousedown", onMouseDown, true);
    win.addEventListener("mousemove", onMouseMove, true);
    win.addEventListener("mouseup", onMouseUp, true);
    win.addEventListener("blur", endDrag);
    win.addEventListener(
      "unload",
      () => {
        cancelDrag();
        win.removeEventListener("mousedown", onMouseDown, true);
        win.removeEventListener("mousemove", onMouseMove, true);
        win.removeEventListener("mouseup", onMouseUp, true);
        win.removeEventListener("blur", endDrag);
      },
      { once: true },
    );
    // The window load event may already have fired by the time this runs.
    if (doc.readyState === "complete") startWatching();
    else win.addEventListener("load", startWatching, { once: true });
  },
};
