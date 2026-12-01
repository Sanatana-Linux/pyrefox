// Library page: Bookmarks, History, Downloads and Tab Groups in one page, with
// checkbox multi-select and bulk management. Lit port of the theme's
// resources/library/library.mjs. Runs as a privileged chrome:// document and
// renders into light DOM so library.css applies unchanged.
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";
import { MozLitElement } from "chrome://global/content/lit-utils.mjs";

const lazy = {} as { PlacesUtils: PlacesUtilsT; Downloads: DownloadsT };
ChromeUtils.defineESModuleGetters(lazy, {
  PlacesUtils: "resource://gre/modules/PlacesUtils.sys.mjs",
  Downloads: "resource://gre/modules/Downloads.sys.mjs",
});

type View = "bookmarks" | "history" | "downloads" | "groups";
type ListView = Exclude<View, "groups">;

const VIEWS: readonly View[] = ["bookmarks", "history", "downloads", "groups"];
const LABELS: Record<View, string> = {
  bookmarks: "Bookmarks",
  history: "History",
  downloads: "Downloads",
  groups: "Tab Groups",
};
const EMPTY: Record<View, string> = {
  bookmarks: "No bookmarks.",
  history: "No history.",
  downloads: "No downloads.",
  groups: "No tab groups.",
};
const isView = (v: string): v is View => (VIEWS as readonly string[]).includes(v);
const FALLBACK_ICON = "chrome://global/skin/icons/defaultFavicon.svg";

interface Action {
  label: string;
  title?: string;
  danger?: boolean;
  run: () => unknown;
}
interface Row {
  key: string;
  title: string | null;
  url: string;
  image?: string;
  meta?: string;
  actions: Action[];
}
interface Group {
  name: string;
  rows: Row[];
}

function getChromeWindow(): MozChromeWindow | null {
  const bc = window.browsingContext;
  return (
    bc?.topChromeWindow ??
    bc?.embedderWindowGlobal?.browsingContext?.window ??
    Services.wm.getMostRecentWindow("navigator:browser")
  );
}

/** Human readable byte size, or "" when the size is unknown. */
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? value : value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/** One-line state for a download: progress, size and speed, or why it failed. */
function describeDownload(dl: MozDownload): string {
  if (dl.error) {
    const reason = dl.error.message || "";
    return reason ? `failed — ${reason}` : "failed";
  }
  if (dl.canceled) return "canceled";
  const total = formatBytes(dl.totalBytes);
  if (dl.succeeded) return total ? `${total} · complete` : "complete";
  if (dl.stopped) {
    const partial = formatBytes(dl.currentBytes);
    return partial ? `paused · ${partial}` : "paused";
  }
  const parts: string[] = [];
  if (dl.hasProgress) parts.push(`${Math.min(100, Math.round(dl.progress))}%`);
  const current = formatBytes(dl.currentBytes);
  if (current && total) parts.push(`${current} of ${total}`);
  else if (current) parts.push(current);
  const speed = formatBytes(dl.speed);
  if (speed) parts.push(`${speed}/s`);
  return parts.length ? parts.join(" · ") : "downloading";
}

const formatDate = (us: number | null) => (us ? new Date(us / 1000).toLocaleString() : "");
const downloadKey = (dl: MozDownload) => dl.target?.path || String(dl.id);

async function deleteFile(path?: string): Promise<void> {
  if (!path) return;
  try {
    await IOUtils.remove(path, { ignoreAbsent: true });
  } catch {
    /* ignore */
  }
}

/** Cancel a running download (to release the file), optionally delete the file, then drop it. */
async function removeDownload(dl: MozDownload, deleteFileToo: boolean): Promise<void> {
  if (!(dl.succeeded || dl.canceled || dl.error)) {
    try {
      await dl.cancel();
    } catch {
      /* already finished or not cancellable */
    }
  }
  if (deleteFileToo) await deleteFile(dl.target?.path);
  try {
    const list = await lazy.Downloads.getList(lazy.Downloads.ALL);
    await list.remove(dl);
  } catch {
    /* ignore */
  }
}

async function sqlRows<T>(query: string, mapper: (r: MozStorageRow) => T): Promise<T[]> {
  const db = await lazy.PlacesUtils.promiseDBConnection();
  return (await db.execute(query)).map(mapper);
}

function copyToClipboard(text: string): void {
  try {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
  } catch {
    /* ignore */
  }
}

function groupsOf(win: MozChromeWindow): { group: MozTabGroup; tabs: MozTab[] }[] {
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

const openAction = (run: () => unknown): Action => ({ label: "Open", run });
const deleteAction = (run: () => unknown): Action => ({ label: "Delete", danger: true, run });

class VaporfoxLibrary extends MozLitElement {
  #win = getChromeWindow();
  #view: View = "bookmarks";
  #query = "";
  #rows: Record<ListView, Row[] | null> = { bookmarks: null, history: null, downloads: null };
  #groups: Group[] | null = null;
  #selection = new Map<View, Set<string>>();
  #downloads: { list: DownloadList; view: DownloadView } | null = null;
  #watching = false;
  #refreshTimer = 0;
  #onHash = () => {
    const v = location.hash.replace(/^#/, "");
    if (isView(v)) this.#selectView(v);
  };

  protected createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    const initial = location.hash.replace(/^#/, "");
    if (isView(initial)) this.#view = initial;
    window.addEventListener("hashchange", this.#onHash);
    if (this.#win) {
      void this.#loadBookmarks();
      void this.#loadHistory();
      void this.#loadDownloads();
      this.#loadGroups();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("hashchange", this.#onHash);
    clearTimeout(this.#refreshTimer);
    if (this.#downloads) void this.#downloads.list.removeView(this.#downloads.view);
  }

  /* ------------------------------------------------------------ state */

  #sel(view: View): Set<string> {
    let s = this.#selection.get(view);
    if (!s) this.#selection.set(view, (s = new Set()));
    return s;
  }

  #keys(view: View): string[] {
    return view === "groups" ? [] : (this.#rows[view] ?? []).map((r) => r.key);
  }

  #count(view: View): number | undefined {
    return view === "groups" ? this.#groups?.length : this.#rows[view]?.length;
  }

  #selectView(view: View) {
    this.#view = view;
    this.requestUpdate();
  }

  #toggle(view: View, key: string, on: boolean) {
    const s = this.#sel(view);
    if (on) s.add(key);
    else s.delete(key);
    this.requestUpdate();
  }

  #selectAll(on: boolean) {
    const s = this.#sel(this.#view);
    s.clear();
    if (on) for (const k of this.#keys(this.#view)) s.add(k);
    this.requestUpdate();
  }

  #clearSelection() {
    this.#sel(this.#view).clear();
    this.requestUpdate();
  }

  #openUrl(url: string) {
    if (url) this.#win?.openTrustedLinkIn(url, "tab");
  }

  /* ------------------------------------------------------------ loaders */

  async #loadBookmarks() {
    const rows = await sqlRows(
      `SELECT b.guid AS guid, p.url AS url, b.title AS title, b.dateAdded AS dateAdded
         FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id
        WHERE b.type = 1
        ORDER BY b.dateAdded DESC LIMIT 1000`,
      (r) => ({
        guid: r.getResultByName("guid") as string,
        url: r.getResultByName("url") as string,
        title: r.getResultByName("title") as string | null,
        date: r.getResultByName("dateAdded") as number | null,
      }),
    );
    this.#rows.bookmarks = rows.map((b) => ({
      key: b.guid,
      title: b.title,
      url: b.url,
      meta: formatDate(b.date),
      actions: [
        openAction(() => this.#openUrl(b.url)),
        deleteAction(async () => {
          await lazy.PlacesUtils.bookmarks.remove(b.guid);
          await this.#loadBookmarks();
        }),
      ],
    }));
    this.#sel("bookmarks").clear();
    this.requestUpdate();
  }

  async #loadHistory() {
    const rows = await sqlRows(
      `SELECT p.url AS url, p.title AS title, p.last_visit_date AS lastVisit
         FROM moz_places p
        WHERE p.hidden = 0 AND p.last_visit_date IS NOT NULL
        ORDER BY p.last_visit_date DESC LIMIT 1000`,
      (r) => ({
        url: r.getResultByName("url") as string,
        title: r.getResultByName("title") as string | null,
        lastVisit: r.getResultByName("lastVisit") as number | null,
      }),
    );
    this.#rows.history = rows.map((h) => ({
      key: h.url,
      title: h.title,
      url: h.url,
      meta: formatDate(h.lastVisit),
      actions: [
        openAction(() => this.#openUrl(h.url)),
        deleteAction(async () => {
          await lazy.PlacesUtils.history.remove(h.url);
          await this.#loadHistory();
        }),
      ],
    }));
    this.#sel("history").clear();
    this.requestUpdate();
  }

  #downloadRow(dl: MozDownload): Row {
    const path = dl.target?.path ?? "";
    const sourceUrl = dl.source?.url ?? "";
    const failedOrIncomplete = !!dl.error || (!dl.succeeded && !dl.canceled);
    const actions: Action[] = [];
    if (failedOrIncomplete) {
      actions.push({
        label: "Retry",
        title: "Restart this download",
        run: async () => {
          try {
            await dl.start();
          } catch {
            /* ignore */
          }
          await this.#loadDownloads();
        },
      });
    }
    if (sourceUrl) {
      actions.push({ label: "Copy link", title: sourceUrl, run: () => copyToClipboard(sourceUrl) });
    }
    actions.push(
      openAction(() => dl.launch?.().catch(() => {})),
      deleteAction(async () => {
        await removeDownload(dl, false);
        await this.#loadDownloads();
      }),
      {
        label: "Delete file",
        title: "Delete the downloaded file from disk as well",
        danger: true,
        run: async () => {
          await removeDownload(dl, true);
          await this.#loadDownloads();
        },
      },
    );
    return {
      key: downloadKey(dl),
      title: path.split(/[\\/]/).pop() || path,
      url: path,
      meta: describeDownload(dl),
      actions,
    };
  }

  async #loadDownloads() {
    let downloads: MozDownload[] = [];
    try {
      downloads = await (await lazy.Downloads.getList(lazy.Downloads.ALL)).getAll();
    } catch {
      downloads = [];
    }
    await this.#watchDownloads();
    this.#rows.downloads = downloads.map((dl) => this.#downloadRow(dl));
    // Live refreshes keep the selection but drop rows that are gone.
    const keys = new Set(this.#keys("downloads"));
    const sel = this.#sel("downloads");
    for (const k of [...sel]) if (!keys.has(k)) sel.delete(k);
    this.requestUpdate();
  }

  /** Re-render on download progress, debounced: one transfer reports several times a second. */
  async #watchDownloads() {
    if (this.#watching) return;
    this.#watching = true;
    try {
      const list = await lazy.Downloads.getList(lazy.Downloads.ALL);
      const refresh = () => {
        if (this.#view !== "downloads" || this.#refreshTimer) return;
        this.#refreshTimer = window.setTimeout(() => {
          this.#refreshTimer = 0;
          if (this.#view === "downloads") void this.#loadDownloads();
        }, 400);
      };
      const view: DownloadView = {
        onDownloadAdded: refresh,
        onDownloadChanged: refresh,
        onDownloadRemoved: refresh,
      };
      await list.addView(view);
      this.#downloads = { list, view };
    } catch {
      this.#watching = false;
    }
  }

  #loadGroups() {
    const win = this.#win;
    if (!win) return;
    this.#groups = groupsOf(win).map(({ group, tabs }) => ({
      name: group.name || "Group",
      rows: tabs.map((tab) => {
        const spec = tab.linkedBrowser?.currentURI?.spec;
        return {
          key: spec ?? tab.label,
          title: tab.label,
          url: spec ?? "",
          image: tab.image,
          actions: [
            openAction(() => {
              if (tab.hidden) tab.hidden = false;
              win.gBrowser.selectedTab = tab;
              win.focus();
            }),
            deleteAction(() => win.gBrowser.removeTab(tab)),
          ],
        };
      }),
    }));
    this.requestUpdate();
  }

  async #bulkDelete(deleteFiles: boolean) {
    const view = this.#view;
    const keys = [...this.#sel(view)];
    if (!keys.length) return;
    if (view === "bookmarks") {
      for (const guid of keys) {
        try {
          await lazy.PlacesUtils.bookmarks.remove(guid);
        } catch {
          /* ignore */
        }
      }
      await this.#loadBookmarks();
    } else if (view === "history") {
      try {
        await lazy.PlacesUtils.history.remove(keys);
      } catch {
        /* ignore */
      }
      await this.#loadHistory();
    } else if (view === "downloads") {
      const list = await lazy.Downloads.getList(lazy.Downloads.ALL);
      for (const dl of await list.getAll()) {
        if (keys.includes(downloadKey(dl))) await removeDownload(dl, deleteFiles);
      }
      await this.#loadDownloads();
    }
    // Tab groups have no bulk action: use the per-row Delete.
  }

  /* ------------------------------------------------------------ render */

  render() {
    return html`
      <header class="page-header">
        <h1 class="page-title">Library</h1>
        <input
          id="lib-search"
          class="search-input"
          type="search"
          placeholder="Search…"
          aria-label="Search library"
          autocomplete="off"
          spellcheck="false"
          @input=${(e: Event) => {
            this.#query = (e.target as HTMLInputElement).value;
            this.requestUpdate();
          }}
        />
      </header>
      <nav class="tab-nav" role="tablist" aria-label="Library views">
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
      ${this.#renderBulkbar()}
      <main class="panels">${VIEWS.map((v) => this.#renderPanel(v))}</main>
    `;
  }

  #renderBulkbar() {
    const view = this.#view;
    const sel = this.#sel(view);
    const n = sel.size;
    const keys = this.#keys(view);
    const all = keys.length > 0 && keys.every((k) => sel.has(k));
    return html`<div class="bulkbar" id="bulkbar" ?hidden=${view === "groups"}>
      <label class="bulk-select-all">
        <input
          type="checkbox"
          id="select-all"
          .checked=${all}
          .indeterminate=${n > 0 && !all}
          @change=${(e: Event) => this.#selectAll((e.target as HTMLInputElement).checked)}
        />
        Select all
      </label>
      <span class="bulk-count" id="bulk-count">${n} selected</span>
      <button
        class="bulk-btn bulk-danger"
        id="bulk-delete"
        type="button"
        ?disabled=${n === 0}
        @click=${() => this.#bulkDelete(false)}
      >
        Delete selected
      </button>
      <button
        class="bulk-btn bulk-danger"
        id="bulk-delete-files"
        type="button"
        ?disabled=${n === 0}
        ?hidden=${view !== "downloads"}
        @click=${() => this.#bulkDelete(true)}
      >
        Delete + files
      </button>
      <button
        class="bulk-btn"
        id="bulk-clear"
        type="button"
        ?disabled=${n === 0}
        @click=${() => this.#clearSelection()}
      >
        Clear
      </button>
    </div>`;
  }

  #renderPanel(view: View) {
    const hidden = view !== this.#view;
    if (view === "groups") {
      const groups = this.#groups;
      return html`<section class="panel" data-panel="groups" role="tabpanel" ?hidden=${hidden}>
        <div class="groups" id="groups">
          ${(groups ?? []).map(
            (g) => html`<section class="group">
              <div class="group-head">
                <h3 class="group-title">${g.name}</h3>
                <span class="group-count">${g.rows.length}</span>
              </div>
              <ul class="rows">
                ${g.rows.map((r) => this.#renderRow(r, "groups"))}
              </ul>
            </section>`,
          )}
        </div>
        <p class="empty" data-empty="groups" ?hidden=${groups === null || groups.length > 0}>
          ${EMPTY.groups}
        </p>
      </section>`;
    }
    const rows = this.#rows[view];
    return html`<section class="panel" data-panel=${view} role="tabpanel" ?hidden=${hidden}>
      <ul class="rows" id=${`rows-${view}`}>
        ${(rows ?? []).map((r) => this.#renderRow(r, view))}
      </ul>
      <p class="empty" data-empty=${view} ?hidden=${rows === null || rows.length > 0}>
        ${EMPTY[view]}
      </p>
    </section>`;
  }

  #renderRow(r: Row, view: View) {
    const sel = this.#sel(view);
    const text = `${r.title ?? ""} ${r.url ?? ""} ${r.meta ?? ""}`.toLowerCase();
    const q = this.#query.trim().toLowerCase();
    return html`<li
      class="row"
      data-key=${r.key}
      data-text=${text}
      ?hidden=${q !== "" && !text.includes(q)}
      @click=${(e: MouseEvent) => {
        if ((e.target as Element).closest("button, input")) return;
        this.#toggle(view, r.key, !sel.has(r.key));
      }}
    >
      <input
        type="checkbox"
        class="row-check"
        .checked=${sel.has(r.key)}
        @change=${(e: Event) => this.#toggle(view, r.key, (e.target as HTMLInputElement).checked)}
      />
      <img class="row-icon" alt="" src=${r.image || FALLBACK_ICON} />
      <div class="row-main">
        <div class="row-title">${r.title || r.url || "(untitled)"}</div>
        ${r.url ? html`<div class="row-url">${r.url}</div>` : nothing}
      </div>
      ${r.meta ? html`<div class="row-meta">${r.meta}</div>` : nothing}
      <div class="row-actions">
        ${r.actions.map(
          (a) => html`<button
            class=${a.danger ? "row-btn row-danger" : "row-btn"}
            type="button"
            title=${a.title ?? nothing}
            @click=${a.run}
          >
            ${a.label}
          </button>`,
        )}
      </div>
    </li>`;
  }
}

customElements.define("vaporfox-library", VaporfoxLibrary);
