// Home / new-tab page: All-Tabs-Menu content + Firefox View sections, as a
// tab panel with a 5-column card grid. Lit port of the theme's
// resources/home/home.mjs. Runs as a privileged chrome:// document and renders
// into light DOM so home.css applies unchanged.
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";
import { MozLitElement } from "chrome://global/content/lit-utils.mjs";

const lazy = {} as { SyncedTabs: SyncedTabsT; SessionStore: SessionStoreT };
ChromeUtils.defineESModuleGetters(lazy, {
  SyncedTabs: "resource://services-sync/SyncedTabs.sys.mjs",
  SessionStore: "moz-src:///browser/components/sessionstore/SessionStore.sys.mjs",
});

type View = "open" | "hidden" | "groups" | "devices" | "closed";

const VIEWS: readonly View[] = ["open", "hidden", "groups", "devices", "closed"];
const LABELS: Record<View, string> = {
  open: "Open Tabs",
  hidden: "Hidden Tabs",
  groups: "Groups",
  devices: "Other Devices",
  closed: "Recently Closed",
};
const EMPTY: Record<View, string> = {
  open: "No open tabs.",
  hidden: "No hidden tabs.",
  groups: "No tab groups.",
  devices: "No synced devices found.",
  closed: "No recently closed tabs.",
};
const FALLBACK_ICON = "chrome://global/skin/icons/defaultFavicon.svg";
const TAB_EVENTS = [
  "TabOpen",
  "TabClose",
  "TabSelect",
  "TabMove",
  "TabAttrModified",
  "TabHide",
  "TabShow",
  "TabGroupChange",
  "TabGroupRemoved",
  "TabGroupCreateByUser",
  "TabGroupUpdate",
];

interface MenuItem {
  label: string;
  onSelect?: () => unknown;
  disabled?: boolean;
  submenu?: MenuItem[];
}
interface MenuState {
  x: number;
  y: number;
  items: MenuItem[];
  back: MenuItem[] | null;
}
interface Card {
  title?: string | null;
  url: string;
  image?: string | null;
  badges: string[];
  onActivate?: () => unknown;
  onClose?: () => unknown;
  /** Built when the menu opens, so labels reflect the current tab state. */
  menu?: () => MenuItem[];
}
interface CardGroup {
  title: string;
  text: string;
  color?: string;
  /** Only tab groups have a header menu; device sections don't. */
  menu?: () => MenuItem[];
  cards: Card[];
}

function getChromeWindow(): MozChromeWindow | null {
  const bc = window.browsingContext;
  return (
    bc?.topChromeWindow ??
    bc?.embedderWindowGlobal?.browsingContext?.window ??
    Services.wm.getMostRecentWindow("navigator:browser")
  );
}

function copyToClipboard(text: string): void {
  try {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------ actions */

function activate(tab: MozTab, win: MozChromeWindow): void {
  if (tab.hidden) tab.hidden = false;
  win.gBrowser.selectedTab = tab;
  win.focus();
}

function openUrl(url: string, win: MozChromeWindow): void {
  if (url) win.openTrustedLinkIn(url, "tab");
}

/** Restore a closed entry and return the new tab (or []). */
function restoreEntry(entry: ClosedTabEntry, win: MozChromeWindow): MozTab[] {
  const res = lazy.SessionStore.undoCloseById(entry.closedId, win) as MozTab | null;
  const tab = res?.linkedBrowser ? res : win.gBrowser.selectedTab;
  return tab ? [tab] : [];
}

/** Open a synced URL as a new tab and return it (or []). */
function openSynced(url: string, win: MozChromeWindow): MozTab[] {
  if (!url) return [];
  const tab = win.gBrowser.addTrustedTab(url);
  return tab ? [tab] : [];
}

/* ------------------------------------------------------------ tab groups */

function groupsOf(win: MozChromeWindow): { group: MozTabGroup; tabs: MozTab[] }[] {
  // Collect <tab-group> elements from every plausible source so this works
  // regardless of layout (horizontal / vertical / re-parented strip).
  const set = new Set<MozTabGroup>();
  const container = win.gBrowser?.tabContainer;
  if (container) for (const g of container.querySelectorAll<MozTabGroup>("tab-group")) set.add(g);
  for (const g of win.document.querySelectorAll<MozTabGroup>("tab-group")) set.add(g);
  for (const t of win.gBrowser?.tabs ?? []) if (t.group) set.add(t.group);
  const out: { group: MozTabGroup; tabs: MozTab[] }[] = [];
  for (const group of set) {
    const tabs = [...group.tabs];
    if (tabs.length) out.push({ group, tabs });
  }
  return out;
}

/**
 * Create a group for `tabs` and open the native tab-group editor so it can be
 * named. A user-triggered metrics context makes Firefox dispatch
 * `TabGroupCreateByUser`, which opens the editor itself; it is also opened
 * explicitly as a fallback.
 */
function createGroupWithEditor(win: MozChromeWindow, tabs: MozTab[]): void {
  const gb = win.gBrowser;
  let metricsContext: unknown = null;
  try {
    metricsContext = gb.TabMetrics.userTriggeredContext(gb.TabMetrics.METRIC_SOURCE.TAB_MENU);
  } catch {
    metricsContext = null;
  }
  const group = gb.addTabGroup(tabs, metricsContext ? { metricsContext } : {});
  if (!group) return;
  Services.tm.dispatchToMainThread(() => {
    try {
      if (gb.tabGroupMenu?.panel?.state === "closed") gb.tabGroupMenu.openCreateModal(group);
    } catch {
      /* ignore */
    }
  });
}

/** Submenu that adds the resolved tab(s) to an existing group or a new one. */
function addToGroupSubmenu(win: MozChromeWindow, resolveTabs: () => MozTab[]): MenuItem {
  const items: MenuItem[] = groupsOf(win).map(({ group }) => ({
    label: group.name || "Group",
    onSelect: () => {
      const tabs = resolveTabs();
      if (tabs.length) group.addTabs(tabs);
    },
  }));
  items.push({
    label: "New Group…",
    onSelect: () => {
      const tabs = resolveTabs();
      if (tabs.length) createGroupWithEditor(win, tabs);
    },
  });
  return { label: "Add to Tab Group", submenu: items };
}

/* ------------------------------------------------------------ per-source menus */

function tabMenu(tab: MozTab, win: MozChromeWindow): MenuItem[] {
  const gb = win.gBrowser;
  const onTop = !!tab.pinned;
  const items: MenuItem[] = [
    { label: "Switch to Tab", onSelect: () => activate(tab, win) },
    { label: "Reload", onSelect: () => gb.reloadTab(tab) },
    { label: "Duplicate", onSelect: () => gb.duplicateTab(tab) },
    {
      label: onTop ? "Unpin Tab" : "Pin Tab",
      onSelect: () => (onTop ? gb.unpinTab(tab) : gb.pinTab(tab)),
    },
    { label: "Move to New Window", onSelect: () => gb.replaceTabWithWindow(tab) },
    { label: tab.muted ? "Unmute Tab" : "Mute Tab", onSelect: () => tab.toggleMuteAudio() },
    { label: "Copy URL", onSelect: () => copyToClipboard(tab.linkedBrowser?.currentURI?.spec ?? "") },
    addToGroupSubmenu(win, () => [tab]),
  ];
  if (tab.hidden) {
    items.unshift({
      label: "Unhide Tab",
      onSelect: () => (gb.showTab ? gb.showTab(tab) : (tab.hidden = false)),
    });
  }
  items.push(
    { label: "Close Tab", onSelect: () => gb.removeTab(tab) },
    { label: "Close Other Tabs", onSelect: () => gb.removeAllTabsBut(tab) },
  );
  return items;
}

function closedMenu(entry: ClosedTabEntry, win: MozChromeWindow): MenuItem[] {
  return [
    { label: "Restore Tab", onSelect: () => lazy.SessionStore.undoCloseById(entry.closedId) },
    addToGroupSubmenu(win, () => restoreEntry(entry, win)),
    { label: "Copy URL", onSelect: () => copyToClipboard(entry.url ?? "") },
  ];
}

function syncedMenu(tab: SyncedTab, win: MozChromeWindow): MenuItem[] {
  return [
    { label: "Open on This Device", onSelect: () => openUrl(tab.url, win) },
    addToGroupSubmenu(win, () => openSynced(tab.url, win)),
    { label: "Copy URL", onSelect: () => copyToClipboard(tab.url ?? "") },
  ];
}

function groupMenu(group: MozTabGroup, win: MozChromeWindow): MenuItem[] {
  return [
    {
      label: group.collapsed ? "Expand Group" : "Collapse Group",
      onSelect: () => (group.collapsed = !group.collapsed),
    },
    { label: "Ungroup Tabs", onSelect: () => group.ungroupTabs?.() },
    {
      label: "Close Group",
      onSelect: () => [...group.tabs].forEach((t) => win.gBrowser.removeTab(t)),
    },
  ];
}

/* ------------------------------------------------------------ card data */

const isHidden = (tab: MozTab) => tab.hidden || tab.getAttribute("hidden") === "true";

function tabCard(tab: MozTab, win: MozChromeWindow): Card {
  const badges: string[] = [];
  if (tab.pinned) badges.push("pinned");
  if (tab.selected) badges.push("current");
  if (tab.muted) badges.push("muted");
  if (tab.group) badges.push(tab.group.name || "group");
  return {
    title: tab.label,
    url: tab.linkedBrowser?.currentURI?.spec ?? "",
    image: tab.image,
    badges,
    onActivate: () => activate(tab, win),
    onClose: () => win.gBrowser.removeTab(tab),
    menu: () => tabMenu(tab, win),
  };
}

const cardText = (c: Card) => `${c.title ?? ""} ${c.url ?? ""}`.toLowerCase();

class VaporfoxHome extends MozLitElement {
  #win = getChromeWindow();
  #view: View = "open";
  #query = "";
  #open: Card[] = [];
  #hiddenTabs: Card[] = [];
  #closed: Card[] = [];
  #groups: CardGroup[] = [];
  #devices: CardGroup[] = [];
  /** null until SyncedTabs answers; the nav count and empty note wait for it. */
  #deviceCount: number | null = null;
  #menu: MenuState | null = null;
  #refresh = () => this.#refreshAll();
  #onSync = () => void this.#loadDevices();
  #hideMenu = () => {
    if (!this.#menu) return;
    this.#menu = null;
    this.requestUpdate();
  };
  #onDocContext = (e: MouseEvent) => {
    if (!(e.target as Element | null)?.closest?.(".card")) this.#hideMenu();
  };
  #onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") this.#hideMenu();
  };

  protected createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("click", this.#hideMenu);
    document.addEventListener("contextmenu", this.#onDocContext);
    document.addEventListener("keydown", this.#onKey);
    window.addEventListener("blur", this.#hideMenu);
    const win = this.#win;
    if (!win) return;
    const tc = win.gBrowser?.tabContainer;
    if (tc) for (const ev of TAB_EVENTS) tc.addEventListener(ev, this.#refresh);
    Services.obs.addObserver(this.#refresh, "sessionstore-closed-objects-changed");
    Services.obs.addObserver(this.#onSync, "services.sync.tabs.changed");
    this.#refreshAll();
    // Re-render once the window has settled (groups / hidden tabs may populate
    // slightly after this page loads).
    Services.tm.dispatchToMainThread(this.#refresh);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("click", this.#hideMenu);
    document.removeEventListener("contextmenu", this.#onDocContext);
    document.removeEventListener("keydown", this.#onKey);
    window.removeEventListener("blur", this.#hideMenu);
    const win = this.#win;
    if (!win) return;
    const tc = win.gBrowser?.tabContainer;
    if (tc) for (const ev of TAB_EVENTS) tc.removeEventListener(ev, this.#refresh);
    Services.obs.removeObserver(this.#refresh, "sessionstore-closed-objects-changed");
    Services.obs.removeObserver(this.#onSync, "services.sync.tabs.changed");
  }

  /** Clamp the open menu inside the viewport once it has a size. */
  protected updated() {
    if (!this.#menu) return;
    const el = this.querySelector<HTMLElement>("#context-menu");
    if (!el) return;
    const { x, y } = this.#menu;
    const rect = el.getBoundingClientRect();
    el.style.left = `${Math.max(4, Math.min(x, window.innerWidth - rect.width - 8))}px`;
    el.style.top = `${Math.max(4, Math.min(y, window.innerHeight - rect.height - 8))}px`;
  }

  /* ------------------------------------------------------------ data */

  #refreshAll() {
    const win = this.#win;
    if (!win) return;
    const tabs = [...win.gBrowser.tabs];
    this.#open = tabs.map((t) => tabCard(t, win));
    this.#hiddenTabs = tabs.filter(isHidden).map((t) => tabCard(t, win));
    const groups = groupsOf(win);
    this.#groups = groups.map(({ group, tabs: gt }) => ({
      title: group.name || "Group",
      text: (group.name ?? "").toLowerCase(),
      color: group.color,
      menu: () => groupMenu(group, win),
      cards: gt.map((t) => tabCard(t, win)),
    }));
    let entries: ClosedTabEntry[] = [];
    try {
      entries = lazy.SessionStore.getClosedTabData(win) ?? [];
    } catch {
      entries = [];
    }
    this.#closed = entries.map((entry) => ({
      title: entry.title,
      url: entry.url ?? "",
      image: entry.image,
      badges: ["closed"],
      onActivate: () => lazy.SessionStore.undoCloseById(entry.closedId),
      menu: () => closedMenu(entry, win),
    }));
    this.requestUpdate();
    void this.#loadDevices();
    if (Services.prefs.getBoolPref("userchrome.home.debug", false)) {
      console.log("[home] refresh", {
        open: tabs.length,
        hidden: tabs.filter(isHidden).length,
        groups: groups.length,
        groupEls: win.gBrowser.tabContainer?.querySelectorAll("tab-group").length,
      });
    }
  }

  async #loadDevices() {
    const win = this.#win;
    if (!win) return;
    let clients: SyncedClient[] = [];
    try {
      clients = (await lazy.SyncedTabs.getTabClients()) ?? [];
    } catch {
      clients = [];
    }
    const devices: CardGroup[] = [];
    let total = 0;
    for (const client of clients) {
      const tabs = client.tabs ?? [];
      if (!tabs.length) continue;
      total += tabs.length;
      devices.push({
        title: client.name || client.id || "Device",
        text: (client.name ?? "").toLowerCase(),
        cards: tabs.map((tab) => ({
          title: tab.title,
          url: tab.url,
          image: tab.icon,
          badges: ["synced"],
          onActivate: () => openUrl(tab.url, win),
          menu: () => syncedMenu(tab, win),
        })),
      });
    }
    this.#devices = devices;
    this.#deviceCount = total;
    this.requestUpdate();
  }

  #count(view: View): number | undefined {
    if (!this.#win) return undefined;
    switch (view) {
      case "open":
        return this.#open.length;
      case "hidden":
        return this.#hiddenTabs.length;
      case "groups":
        return this.#groups.length;
      case "devices":
        return this.#deviceCount ?? undefined;
      case "closed":
        return this.#closed.length;
    }
  }

  #openMenu(x: number, y: number, items: MenuItem[], back: MenuItem[] | null = null) {
    this.#menu = { x, y, items, back };
    this.requestUpdate();
  }

  #selectView(view: View) {
    this.#view = view;
    this.requestUpdate();
  }

  /* ------------------------------------------------------------ render */

  render() {
    const q = this.#query.trim().toLowerCase();
    return html`
      <header class="page-header">
        <h1 class="page-title">Tabs</h1>
        <input
          id="home-search"
          class="search-input"
          type="search"
          placeholder="Search tabs…"
          aria-label="Search tabs"
          autocomplete="off"
          spellcheck="false"
          @input=${(e: Event) => {
            this.#query = (e.target as HTMLInputElement).value;
            this.requestUpdate();
          }}
        />
      </header>
      <nav class="tab-nav" id="view-nav" role="tablist" aria-label="Tab views">
        ${VIEWS.map(
          (v) => html`<button
            class="tab-nav-item"
            role="tab"
            data-view=${v}
            aria-selected=${String(v === this.#view)}
            data-count=${this.#count(v) ?? nothing}
            @click=${() => this.#selectView(v)}
          >
            ${LABELS[v]}
          </button>`,
        )}
      </nav>
      <main class="panels">${VIEWS.map((v) => this.#renderPanel(v, q))}</main>
      ${this.#renderMenu()}
    `;
  }

  #renderPanel(view: View, q: string) {
    const count = this.#count(view);
    const emptyHidden = count === undefined || count > 0;
    let body: unknown;
    if (view === "groups" || view === "devices") {
      const groups = view === "groups" ? this.#groups : this.#devices;
      body = html`<div class="groups" id=${view}>${groups.map((g) => this.#renderGroup(g, q))}</div>`;
    } else {
      const cards = view === "open" ? this.#open : view === "hidden" ? this.#hiddenTabs : this.#closed;
      body = html`<div class="grid" id=${`grid-${view}`}>${cards.map((c) => this.#renderCard(c, q))}</div>`;
    }
    return html`<section class="panel" data-panel=${view} role="tabpanel" ?hidden=${view !== this.#view}>
      ${body}
      <p class="empty" data-empty=${view} ?hidden=${emptyHidden}>${EMPTY[view]}</p>
    </section>`;
  }

  #renderGroup(g: CardGroup, q: string) {
    const anyCard = g.cards.some((c) => cardText(c).includes(q));
    return html`<section class="group" data-text=${g.text} ?hidden=${q !== "" && !anyCard && !g.text.includes(q)}>
      <div
        class="group-head"
        @contextmenu=${(e: MouseEvent) => {
          if (!g.menu) return;
          e.preventDefault();
          // Without this the document handler closes the menu straight away.
          e.stopPropagation();
          this.#openMenu(e.clientX, e.clientY, g.menu());
        }}
      >
        ${g.menu ? html`<span class="group-dot" data-color=${g.color || nothing}></span>` : nothing}
        <h3 class="group-title">${g.title}</h3>
        <span class="group-count">${g.cards.length}</span>
      </div>
      <div class="grid">${g.cards.map((c) => this.#renderCard(c, q))}</div>
    </section>`;
  }

  #renderCard(c: Card, q: string) {
    const text = cardText(c);
    return html`<div
      class=${c.onActivate ? "card card-activatable" : "card"}
      data-text=${text}
      ?hidden=${q !== "" && !text.includes(q)}
      @click=${(e: MouseEvent) => {
        if ((e.target as Element).closest(".card-close")) return;
        c.onActivate?.();
      }}
      @contextmenu=${(e: MouseEvent) => {
        if (!c.menu) return;
        e.preventDefault();
        e.stopPropagation();
        this.#openMenu(e.clientX, e.clientY, c.menu());
      }}
    >
      <img class="card-icon" alt="" src=${c.image || FALLBACK_ICON} />
      <div class="card-main">
        <div class="card-title">${c.title || c.url || "(untitled)"}</div>
        ${c.url ? html`<div class="card-url">${c.url}</div>` : nothing}
      </div>
      ${c.badges.length
        ? html`<div class="card-badges">${c.badges.map((b) => html`<span class="badge">${b}</span>`)}</div>`
        : nothing}
      ${c.onClose
        ? html`<button
            class="card-close"
            type="button"
            title="Close tab"
            aria-label="Close tab"
            @click=${(e: MouseEvent) => {
              e.preventDefault();
              e.stopPropagation();
              c.onClose?.();
            }}
          >
            ✕
          </button>`
        : nothing}
    </div>`;
  }

  #renderMenu() {
    const m = this.#menu;
    return html`<div id="context-menu" class="context-menu" role="menu" ?hidden=${!m}>
      ${m?.back
        ? html`<button
              class="context-menu-item context-menu-nav"
              type="button"
              @click=${(e: Event) => {
                // Keep the document click handler from closing the menu.
                e.stopPropagation();
                this.#openMenu(m.x, m.y, m.back!);
              }}
            >
              ‹ Back
            </button>
            <hr />`
        : nothing}
      ${(m?.items ?? []).map(
        (item) => html`<button
          class=${item.submenu ? "context-menu-item has-submenu" : "context-menu-item"}
          type="button"
          role="menuitem"
          ?disabled=${!!item.disabled}
          @click=${(e: Event) => {
            if (item.submenu) {
              e.stopPropagation();
              this.#openMenu(m!.x, m!.y, item.submenu, m!.items);
            } else {
              this.#hideMenu();
              item.onSelect?.();
            }
          }}
        >
          ${item.label}
        </button>`,
      )}
    </div>`;
  }
}

customElements.define("vaporfox-home", VaporfoxHome);
