// Port of the theme's JS/quick_tabs.uc.js (Darsh-A, 1.0.1). Floating browser
// containers with a taskbar, URL drag-drop onto the taskbar, "Open Quick Tab"
// on links, "Move to Quick Tab" on tabs, Ctrl+Shift+9 (move current tab) and
// F4 (close focused). Exposes window.QuickTabs (open, openFromCurrent,
// getInfo), which quickTabsSearch uses.
//
// Changes from the theme:
// - Each container's document mousemove/mouseup listeners are removed when
//   the container closes (the theme kept them until the window closed).
// - F4 is set through the keycode attribute. The theme used key="VK_F4",
//   which XUL never matches, so its close shortcut did nothing.
// - Document drag listeners, menu popupshowing listeners and pending timers
//   are removed on unload.
// Kept as in the theme: favicons come from s2.googleusercontent.com, which
// sends each Quick Tab's hostname to Google.
import type { Feature } from "../feature";
import { CONFIG, TASKBAR_ICON, quickTabsCSS } from "./quick-tabs-css";

interface QTBrowser extends Element {
  currentURI?: MozURI | null;
  contentDocument?: Document | null;
  contentTitle?: string;
  webNavigation?: { canGoBack: boolean; canGoForward: boolean; goBack(): void; goForward(): void } | null;
  loadURI(uri: MozURI, opts: { triggeringPrincipal: unknown }): void;
}
interface Container {
  id: number;
  el: HTMLDivElement;
  browser: QTBrowser;
  url: string;
  title: string;
  favicon: HTMLImageElement;
  titleEl: HTMLDivElement;
  backBtn: HTMLButtonElement;
  fwdBtn: HTMLButtonElement;
  minimized: boolean;
  customTitle: boolean;
  closing: boolean;
  interval: number;
  cleanup: (() => void)[];
}
interface QTWindow extends Window {
  gBrowser: TabBrowser;
  gContextMenu?: { linkURL?: string; linkTextStr?: string; onLink?: boolean } | null;
  TabContextMenu?: { contextTab?: MozTab | null };
  QuickTabs?: unknown;
}
type XULDocument = Document & { createXULElement(tag: string): Element };
interface FixedURI extends MozURI {
  scheme: string;
}

function fixup(raw: string): FixedURI | null {
  try {
    const F = Ci.nsIURIFixup as { FIXUP_FLAG_FIX_SCHEME_TYPOS: number; FIXUP_FLAG_ALLOW_KEYWORD_LOOKUP: number };
    const S = Services as unknown as {
      uriFixup: { getFixupURIInfo(s: string, flags: number): { fixedURI?: FixedURI | null } | null };
    };
    return (
      S.uriFixup.getFixupURIInfo(raw.trim(), F.FIXUP_FLAG_FIX_SCHEME_TYPOS | F.FIXUP_FLAG_ALLOW_KEYWORD_LOOKUP)
        ?.fixedURI ?? null
    );
  } catch {
    return null;
  }
}
const contentPrincipal = (uri: MozURI) =>
  (
    Services.scriptSecurityManager as unknown as { createContentPrincipal(u: MozURI, attrs: object): unknown }
  ).createContentPrincipal(uri, {});

function faviconUrl(url: string): string {
  try {
    const host = new URL(url).hostname;
    return `https://s2.googleusercontent.com/s2/favicons?domain_url=https://${host}&sz=16`;
  } catch {
    return 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="%23666"/><text x="8" y="12" text-anchor="middle" fill="white" font-size="10">T</text></svg>';
  }
}
function titleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host && host !== "localhost" && host !== "127.0.0.1") return host;
    return parsed.pathname.split("/")[1] || "Quick Tab";
  } catch {
    return "Quick Tab";
  }
}
const truncate = (text: string, max = 25) => (!text || text.length <= max ? text : text.slice(0, max - 3) + "...");

function dragUrl(dt: DataTransfer | null): string | null {
  if (!dt) return null;
  try {
    if (Array.from(dt.types).some((t) => t === "Files" || t === "application/x-moz-file")) return null;
    const raw = dt.getData("text/uri-list") || dt.getData("text/x-moz-url") || dt.getData("text/plain");
    return raw ? (fixup(raw)?.spec ?? null) : null;
  } catch {
    return null;
  }
}

const tabUrl = (tab: MozTab | null | undefined) => tab?.linkedBrowser?.currentURI?.spec ?? "";
const movable = (url: string) => !!url && !url.startsWith("about:");

export const quickTabs: Feature = {
  name: "quickTabs",
  init(window) {
    const win = window as QTWindow;
    const doc = win.document as XULDocument;
    const containers = new Map<number, Container>();
    const timers = new Set<number>();
    const cleanups: (() => void)[] = [];
    let nextId = 1;
    let expanded = false;
    let lastFocusedId: number | null = null;

    const later = (fn: () => void, ms: number) => {
      const t = win.setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const xul = (tag: string, attrs: Record<string, string>) => {
      const el = doc.createXULElement(tag);
      for (const [k, v] of Object.entries(attrs)) if (v) el.setAttribute(k, v);
      return el;
    };
    const div = (cls: string) => {
      const el = doc.createElement("div");
      el.className = cls;
      return el;
    };
    const removeTab = (tab: MozTab) => {
      try {
        (win.gBrowser as unknown as { removeTab(t: MozTab, o?: object): void }).removeTab(tab, { animate: true });
      } catch {
        /* ignore */
      }
    };

    doc.getElementById("quicktabs-styles")?.remove();
    const style = doc.createElement("style");
    style.id = "quicktabs-styles";
    style.textContent = quickTabsCSS();
    doc.head?.appendChild(style);

    const showNotice = (text: string, color = "#2ecc71") => {
      const n = div("quicktab-notice");
      n.style.background = color;
      n.textContent = text;
      doc.body.appendChild(n);
      later(() => {
        n.style.opacity = "0";
        n.style.transition = "opacity 0.5s";
        later(() => n.remove(), 500);
      }, 2000);
    };

    // Only web content: a data:/javascript: URL loaded with a privileged
    // principal would run with escalated privileges.
    const loadURL = (browser: QTBrowser, url: string) => {
      const uri = fixup(url);
      if (!uri || (uri.scheme !== "http" && uri.scheme !== "https")) return false;
      try {
        browser.loadURI(uri, { triggeringPrincipal: contentPrincipal(uri) });
        return true;
      } catch {
        return false;
      }
    };

    /* --------------------------------------------------------- taskbar */
    const taskbar = () => doc.getElementById("quicktabs-taskbar");
    const setExpanded = (on: boolean) => {
      const tb = taskbar();
      if (!tb) return;
      tb.classList.toggle("expanded", on);
      tb.classList.toggle("collapsed", !on);
      expanded = on;
    };
    const createTaskbar = (): HTMLElement => {
      const existing = taskbar();
      if (existing) return existing;
      const tb = doc.createElement("div");
      tb.id = "quicktabs-taskbar";
      tb.className = "collapsed";
      expanded = false;
      const toggle = doc.createElement("button");
      toggle.className = "quicktabs-taskbar-toggle";
      toggle.innerHTML = TASKBAR_ICON;
      toggle.title = "Quick Tabs";
      tb.append(toggle, div("quicktabs-taskbar-items"));
      doc.body.appendChild(tb);
      toggle.addEventListener("click", () => setExpanded(!expanded));
      tb.addEventListener("dragenter", (e) => {
        if (!dragUrl(e.dataTransfer)) return;
        e.preventDefault();
        e.stopPropagation();
        tb.classList.add("drag-over");
      });
      tb.addEventListener("dragover", (e) => {
        if (!dragUrl(e.dataTransfer)) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "link";
      });
      tb.addEventListener("dragleave", (e) => {
        if (!tb.contains(e.relatedTarget as Node | null)) tb.classList.remove("drag-over");
      });
      tb.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        tb.classList.remove("drag-over");
        const url = dragUrl(e.dataTransfer);
        if (url) createContainer(url);
      });
      return tb;
    };
    const updateTaskbar = () => {
      if (containers.size === 0) {
        taskbar()?.remove();
        return;
      }
      const items = createTaskbar().querySelector(".quicktabs-taskbar-items");
      if (!items) return;
      items.replaceChildren();
      for (const info of containers.values()) {
        const item = div("quicktabs-taskbar-item" + (info.minimized ? " minimized" : ""));
        const fav = doc.createElement("img");
        fav.className = "favicon";
        fav.src = info.favicon.src;
        const title = div("title");
        title.textContent = truncate(info.title, 25);
        title.title = info.title;
        const close = doc.createElement("button");
        close.className = "close-btn";
        close.title = "Close";
        const ci = doc.createElement("img");
        ci.src = "chrome://global/skin/icons/close.svg";
        ci.width = 10;
        ci.height = 10;
        close.appendChild(ci);
        item.append(fav, title, close);
        item.addEventListener("click", (e) => {
          if ((e.target as Element).closest(".close-btn")) return;
          if (info.minimized) restore(info);
          else bringToFront(info);
        });
        close.addEventListener("click", (e) => {
          e.stopPropagation();
          closeContainer(info);
        });
        items.appendChild(item);
      }
    };

    /* ------------------------------------------------ container actions */
    const bringToFront = (info: Container) => {
      for (const c of containers.values()) c.el.style.zIndex = "10000";
      info.el.style.zIndex = "10002";
      lastFocusedId = info.id;
    };
    const minimize = (info: Container) => {
      info.el.classList.add("minimized");
      info.minimized = true;
      updateTaskbar();
    };
    const restore = (info: Container) => {
      info.el.classList.remove("minimized");
      info.minimized = false;
      bringToFront(info);
      updateTaskbar();
    };
    const closeContainer = (info: Container) => {
      if (info.closing) return;
      info.closing = true;
      info.el.style.opacity = "0";
      info.el.style.transform = "scale(0.8)";
      win.clearInterval(info.interval);
      for (const c of info.cleanup) c();
      later(() => {
        info.el.remove();
        containers.delete(info.id);
        updateTaskbar();
      }, 300);
    };

    /* ------------------------------------------------------ containers */
    const makeBtn = (icon: string, tooltip: string) => {
      const btn = doc.createElement("button");
      btn.className = "quicktab-button";
      btn.title = tooltip;
      const img = doc.createElement("img");
      img.src = icon;
      img.width = 14;
      img.height = 14;
      btn.appendChild(img);
      return btn;
    };

    const updateTitle = (info: Container) => {
      if (info.customTitle || info.closing) return;
      try {
        const b = info.browser;
        const spec = b.currentURI?.spec;
        const href = b.contentDocument?.location?.href;
        const current =
          (spec && !spec.startsWith("about:") ? spec : null) ||
          (href && !href.startsWith("about:") ? href : null) ||
          info.url;
        if (current !== info.url) {
          info.url = current;
          info.favicon.src = faviconUrl(current);
        }
        try {
          info.backBtn.disabled = !(b.webNavigation ? b.webNavigation.canGoBack : true);
          info.fwdBtn.disabled = !(b.webNavigation ? b.webNavigation.canGoForward : true);
        } catch {
          /* ignore */
        }
        const cdoc = b.contentDocument;
        const contentTitle = b.contentTitle;
        const pageTitle = cdoc?.title?.trim() ? cdoc.title : contentTitle?.trim() ? contentTitle : null;
        if (pageTitle && !pageTitle.startsWith("http") && !pageTitle.startsWith("about:") && pageTitle !== info.title) {
          info.titleEl.textContent = truncate(pageTitle, 30);
          info.titleEl.title = pageTitle;
          info.title = pageTitle;
          updateTaskbar();
        }
      } catch {
        /* ignore */
      }
    };

    const wire = (
      info: Container,
      header: HTMLElement,
      resize: HTMLElement,
      openTabBtn: HTMLElement,
      minBtn: HTMLElement,
      closeBtn: HTMLElement,
    ) => {
      const { el, titleEl, browser } = info;

      // Double-click the title to rename the container.
      titleEl.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        e.preventDefault();
        const input = doc.createElement("input");
        input.type = "text";
        input.value = info.title;
        input.className = "quicktab-title-editor";
        titleEl.replaceWith(input);
        input.focus();
        input.select();
        const save = () => {
          const t = input.value.trim();
          if (t && t !== info.title) {
            info.title = t;
            info.customTitle = true;
          }
          titleEl.textContent = truncate(info.title, 30);
          titleEl.title = info.title;
          input.replaceWith(titleEl);
          updateTaskbar();
        };
        input.addEventListener("blur", save);
        input.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") {
            input.removeEventListener("blur", save);
            save();
          } else if (ev.key === "Escape") {
            input.removeEventListener("blur", save);
            input.replaceWith(titleEl);
          }
        });
      });

      // Drag by the header, resize from the corner handle.
      let dragging = false;
      let resizing = false;
      let sx = 0;
      let sy = 0;
      let ox = 0;
      let oy = 0;
      let ow = 0;
      let oh = 0;
      header.addEventListener("mousedown", (e) => {
        if ((e.target as Element).closest(".quicktab-button, .quicktab-title-editor")) return;
        dragging = true;
        sx = e.clientX;
        sy = e.clientY;
        const r = el.getBoundingClientRect();
        ox = r.left;
        oy = r.top;
        el.style.zIndex = "10002";
        e.preventDefault();
      });
      resize.addEventListener("mousedown", (e) => {
        resizing = true;
        sx = e.clientX;
        sy = e.clientY;
        ow = el.offsetWidth;
        oh = el.offsetHeight;
        e.preventDefault();
      });
      const onMove = (e: MouseEvent) => {
        if (dragging) {
          const nx = Math.max(0, Math.min(ox + e.clientX - sx, win.innerWidth - el.offsetWidth));
          const ny = Math.max(0, Math.min(oy + e.clientY - sy, win.innerHeight - el.offsetHeight));
          el.style.left = nx + "px";
          el.style.top = ny + "px";
        }
        if (resizing) {
          const r = el.getBoundingClientRect();
          const nw = Math.min(Math.max(CONFIG.minWidth, ow + e.clientX - sx), win.innerWidth - r.left);
          const nh = Math.min(Math.max(CONFIG.minHeight, oh + e.clientY - sy), win.innerHeight - r.top);
          el.style.width = nw + "px";
          el.style.height = nh + "px";
        }
      };
      const onUp = () => {
        if (dragging) {
          dragging = false;
          el.style.zIndex = "10000";
        }
        resizing = false;
      };
      doc.addEventListener("mousemove", onMove);
      doc.addEventListener("mouseup", onUp);
      info.cleanup.push(() => {
        doc.removeEventListener("mousemove", onMove);
        doc.removeEventListener("mouseup", onUp);
      });

      info.backBtn.addEventListener("click", () => {
        try {
          if (browser.webNavigation) browser.webNavigation.goBack();
          else browser.contentDocument?.defaultView?.history.back();
        } catch {
          /* ignore */
        }
      });
      info.fwdBtn.addEventListener("click", () => {
        try {
          if (browser.webNavigation) browser.webNavigation.goForward();
          else browser.contentDocument?.defaultView?.history.forward();
        } catch {
          /* ignore */
        }
      });
      openTabBtn.addEventListener("click", () => {
        try {
          const spec = browser.currentURI?.spec;
          const url = spec && !spec.startsWith("about:") ? spec : info.url;
          if (!movable(url)) return;
          (win.gBrowser as unknown as { addTab(u: string, o: object): unknown }).addTab(url, {
            triggeringPrincipal: contentPrincipal(Services.io.newURI(url)),
            allowInheritPrincipal: false,
          });
          closeContainer(info);
        } catch {
          /* ignore */
        }
      });
      minBtn.addEventListener("click", () => minimize(info));
      closeBtn.addEventListener("click", () => closeContainer(info));
      el.addEventListener("mousedown", () => bringToFront(info));
    };

    const createContainer = (url: string, title = ""): Container | null => {
      if (containers.size >= CONFIG.maxContainers) {
        showNotice(`Quick Tabs limit reached (${CONFIG.maxContainers})`, "#ff6b6b");
        return null;
      }
      const id = nextId++;
      const el = div("quicktab-container");
      el.id = `quicktab-${id}`;

      const header = div("quicktab-header");
      const favicon = doc.createElement("img");
      favicon.className = "quicktab-favicon";
      favicon.src = faviconUrl(url);
      const titleEl = div("quicktab-title");
      const displayTitle = title || titleFromUrl(url);
      titleEl.textContent = truncate(displayTitle, 30);
      titleEl.title = displayTitle;
      const titleSection = div("quicktab-title-section");
      titleSection.append(favicon, titleEl);
      const backBtn = makeBtn("chrome://global/skin/icons/arrow-left.svg", "Back");
      const fwdBtn = makeBtn("chrome://global/skin/icons/arrow-right.svg", "Forward");
      const openTabBtn = makeBtn("chrome://global/skin/icons/open-in-new.svg", "Open in New Tab");
      const minBtn = makeBtn("chrome://global/skin/icons/minus.svg", "Minimize");
      const closeBtn = makeBtn("chrome://global/skin/icons/close.svg", "Close");
      const group = div("quicktab-button-group");
      group.append(backBtn, fwdBtn, openTabBtn, minBtn, closeBtn);
      header.append(titleSection, group);

      const browser = xul("browser", {
        type: "content",
        remote: "true",
        maychangeremoteness: "true",
        disablehistory: "true",
        flex: "1",
        noautohide: "true",
      }) as unknown as QTBrowser;
      browser.className = "quicktab-content";
      const resize = div("quicktab-resize-handle");
      el.append(header, browser, resize);
      doc.body.appendChild(el);

      const m = 20;
      const iw = win.innerWidth;
      const ih = win.innerHeight;
      const cw = Math.min(CONFIG.defaultWidth, iw * 0.9);
      const ch = Math.min(CONFIG.defaultHeight, ih * 0.9);
      let left: number;
      let top: number;
      switch (CONFIG.position) {
        case "top-left":
          left = m;
          top = m;
          break;
        case "top-right":
          left = iw - cw - m;
          top = m;
          break;
        case "bottom-left":
          left = m;
          top = ih - ch - m;
          break;
        case "bottom-right":
          left = iw - cw - m;
          top = ih - ch - m;
          break;
        default:
          left = (iw - cw) / 2;
          top = (ih - ch) / 2;
      }
      el.style.left = Math.max(m, left) + "px";
      el.style.top = Math.max(m, top) + "px";

      const info: Container = {
        id,
        el,
        browser,
        url,
        title: displayTitle,
        favicon,
        titleEl,
        backBtn,
        fwdBtn,
        minimized: false,
        customTitle: false,
        closing: false,
        interval: 0,
        cleanup: [],
      };
      containers.set(id, info);
      wire(info, header, resize, openTabBtn, minBtn, closeBtn);
      loadURL(browser, url);

      const update = () => updateTitle(info);
      for (const ev of ["DOMTitleChanged", "pageshow", "DOMContentLoaded", "load", "locationchange"]) {
        browser.addEventListener(ev, () => later(update, 150));
      }
      info.interval = win.setInterval(update, 2000);
      later(update, 500);

      el.classList.add("visible");
      updateTaskbar();
      return info;
    };

    /* --------------------------------------------------- context menus */
    type HideableItem = Element & { hidden: boolean };
    const contextTab = () => win.TabContextMenu?.contextTab || win.gBrowser?.selectedTab;

    const addLinkMenu = () => {
      const menu = doc.getElementById("contentAreaContextMenu");
      if (!menu) {
        later(addLinkMenu, 500);
        return;
      }
      if (doc.getElementById("qt-context-menuitem")) return;
      const item = xul("menuitem", {
        id: "qt-context-menuitem",
        label: "Open Quick Tab",
        accesskey: CONFIG.linkAccessKey,
      }) as HideableItem;
      const anchor =
        menu.querySelector("#context-openlinkintab") || menu.querySelector("#context-navigation") || menu.firstElementChild;
      if (anchor?.nextElementSibling) menu.insertBefore(item, anchor.nextElementSibling);
      else menu.appendChild(item);
      item.addEventListener("command", () => {
        const cm = win.gContextMenu;
        if (!cm?.linkURL) return;
        const t = (cm.linkTextStr || "").trim();
        createContainer(cm.linkURL, t.length > 50 ? t.slice(0, 47) + "..." : t);
      });
      const onShowing = () => {
        const cm = win.gContextMenu;
        item.hidden = !(cm?.onLink && cm.linkURL);
      };
      menu.addEventListener("popupshowing", onShowing);
      cleanups.push(() => menu.removeEventListener("popupshowing", onShowing));
    };

    const addTabMenu = () => {
      const menu = doc.getElementById("tabContextMenu");
      if (!menu) {
        later(addTabMenu, 500);
        return;
      }
      if (doc.getElementById("qt-tab-context-menuitem")) return;
      const item = xul("menuitem", {
        id: "qt-tab-context-menuitem",
        label: "Move to Quick Tab",
        accesskey: CONFIG.tabAccessKey,
      }) as HideableItem;
      const anchor =
        menu.querySelector("#context_duplicateTab") ||
        menu.querySelector("#context_reloadTab") ||
        menu.querySelector("menuseparator");
      if (anchor?.nextElementSibling) menu.insertBefore(item, anchor.nextElementSibling);
      else menu.appendChild(item);
      item.addEventListener("command", () => {
        const tab = contextTab();
        const url = tabUrl(tab);
        if (!tab || !movable(url)) return;
        if (createContainer(url, tab.getAttribute("label") || "")) removeTab(tab);
      });
      const onShowing = () => {
        try {
          item.hidden = !movable(tabUrl(contextTab()));
        } catch {
          item.hidden = true;
        }
      };
      menu.addEventListener("popupshowing", onShowing);
      cleanups.push(() => menu.removeEventListener("popupshowing", onShowing));
    };

    /* ------------------------------------------------------- shortcuts */
    const setupShortcuts = () => {
      let keyset: Element | null = doc.getElementById("mainKeyset") || doc.querySelector("keyset");
      if (!keyset) {
        const ks = xul("keyset", { id: "quicktabs-keyset" });
        doc.documentElement.appendChild(ks);
        cleanups.push(() => ks.remove());
        keyset = ks;
      }
      // Ctrl+Shift+9 moves the selected tab into a Quick Tab.
      const openKey = xul("key", { id: "qt-key-open", key: CONFIG.openKey, modifiers: CONFIG.openModifiers });
      openKey.addEventListener("command", () => {
        const tab = win.gBrowser?.selectedTab;
        const url = tabUrl(tab);
        if (!tab || !movable(url)) return;
        if (createContainer(url, tab.getAttribute("label") || "") && tab.parentNode) removeTab(tab);
      });
      // F4 closes the focused Quick Tab. VK_ names need keycode, not key.
      const closeKey = xul("key", { id: "qt-key-close", keycode: CONFIG.closeKey, modifiers: CONFIG.closeModifiers });
      closeKey.addEventListener("command", () => {
        const info = lastFocusedId !== null ? containers.get(lastFocusedId) : undefined;
        if (info) closeContainer(info);
      });
      keyset.append(openKey, closeKey);
      cleanups.push(() => {
        openKey.remove();
        closeKey.remove();
      });
    };

    /* ------------------------------------------------------ public API */
    const openFromCurrent = () => {
      const tab = win.gBrowser?.selectedTab;
      const url = tabUrl(tab);
      return tab && movable(url) ? createContainer(url, tab.getAttribute("label") || "") : false;
    };
    win.QuickTabs = {
      open: (url: string, title?: string) => (url ? createContainer(url, title || "") : false),
      openFromCurrent: () => {
        try {
          return openFromCurrent();
        } catch {
          return false;
        }
      },
      getInfo: () => ({
        count: containers.size,
        maxContainers: CONFIG.maxContainers,
        containers: [...containers.values()].map((i) => ({
          id: i.id,
          url: i.url,
          title: i.title,
          minimized: i.minimized,
        })),
      }),
    };

    /* ------------------------------------------------------- lifecycle */
    // Dragging a URL anywhere shows and expands the taskbar as a drop target.
    const onDocDragEnter = (e: DragEvent) => {
      if (!dragUrl(e.dataTransfer)) return;
      createTaskbar().classList.add("drag-over");
      if (!expanded) setExpanded(true);
    };
    const onDocDragEnd = () => {
      taskbar()?.classList.remove("drag-over");
      if (containers.size === 0) taskbar()?.remove();
    };
    try {
      addLinkMenu();
      addTabMenu();
      setupShortcuts();
      doc.addEventListener("dragenter", onDocDragEnter);
      doc.addEventListener("dragend", onDocDragEnd);
    } catch (e) {
      console.error("QuickTabs: Init failed", e);
      showNotice("Quick Tabs failed to load", "#ff6b6b");
    }

    win.addEventListener(
      "unload",
      () => {
        for (const info of containers.values()) {
          win.clearInterval(info.interval);
          for (const c of info.cleanup) c();
        }
        containers.clear();
        for (const t of timers) win.clearTimeout(t);
        doc.removeEventListener("dragenter", onDocDragEnter);
        doc.removeEventListener("dragend", onDocDragEnd);
        for (const c of cleanups) c();
        style.remove();
        taskbar()?.remove();
      },
      { once: true },
    );
  },
};
