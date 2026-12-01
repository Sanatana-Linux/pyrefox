// Logins & Passwords page: list, search, sort, age/usage filters, per-row
// reveal/edit/copy, checkbox multi-select with bulk delete and bulk export,
// import (CSV/JSON) and export (CSV/JSON/HTML). Lit port of the theme's
// resources/logins/logins.mjs. Runs as a privileged chrome:// document and
// renders into light DOM so logins.css applies unchanged. Password reveal and
// export are gated behind OS/primary-password re-auth, like about:logins.
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";
import { MozLitElement } from "chrome://global/content/lit-utils.mjs";

const lazy = {} as {
  LoginHelper: LoginHelperT;
  LoginExport: LoginExportT;
  LoginCSVImport: LoginCSVImportT;
  LoginBreaches: LoginBreachesT;
};
ChromeUtils.defineESModuleGetters(lazy, {
  LoginHelper: "resource://gre/modules/LoginHelper.sys.mjs",
  LoginExport: "resource://gre/modules/LoginExport.sys.mjs",
  LoginCSVImport: "resource://gre/modules/LoginCSVImport.sys.mjs",
  LoginBreaches: "moz-src:///browser/components/aboutlogins/LoginBreaches.sys.mjs",
});

const DAY_MS = 24 * 60 * 60 * 1000;
const AUTH_TIMEOUT_MS = 5 * 60 * 1000; // matches about:logins
const FALLBACK_ICON = "chrome://global/skin/icons/defaultFavicon.svg";
const MASK = "••••••••••";

type SortKey = "origin" | "username" | "timeLastUsed" | "timeCreated" | "timesUsed" | "timePasswordChanged";
type AgeFilter = "all" | "alerts" | "never-used" | "stale-365";
type ExportFormat = "csv" | "json" | "html";

const SORTS: readonly [SortKey, string][] = [
  ["origin", "Sort: Site"],
  ["username", "Sort: Username"],
  ["timeLastUsed", "Sort: Last used"],
  ["timeCreated", "Sort: Date created"],
  ["timesUsed", "Sort: Times used"],
  ["timePasswordChanged", "Sort: Password changed"],
];
const FILTERS: readonly [AgeFilter, string][] = [
  ["all", "All logins"],
  ["alerts", "Alerts"],
  ["never-used", "Never used"],
  ["stale-365", "Not used in a year"],
];
const FORMATS: readonly ExportFormat[] = ["csv", "json", "html"];

interface FilePickerConsts {
  modeOpen: number;
  modeSave: number;
  returnOK: number;
  returnReplace: number;
}
const FP = () => Ci.nsIFilePicker as FilePickerConsts;

function getChromeWindow(): MozChromeWindow | null {
  const bc = window.browsingContext;
  return (
    bc?.topChromeWindow ??
    bc?.embedderWindowGlobal?.browsingContext?.window ??
    Services.wm.getMostRecentWindow("navigator:browser")
  );
}

function copyToClipboard(text: string | null | undefined): void {
  try {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text ?? "");
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------ auth gate */

let authExpirationTime = Number.NEGATIVE_INFINITY;

/** Prompt OS/primary-password re-auth unless a recent one is still valid. Mirrors AboutLoginsParent. */
async function requireAuth(): Promise<boolean> {
  const win = getChromeWindow() as (MozChromeWindow & { gBrowser: { selectedBrowser?: unknown } }) | null;
  const browser = win?.gBrowser?.selectedBrowser ?? null;
  try {
    const { isAuthorized } = await lazy.LoginHelper.requestReauth(
      browser,
      authExpirationTime,
      "Enter your account password to manage logins and passwords.",
      "Logins & Passwords",
      "pwmgr",
    );
    if (isAuthorized) authExpirationTime = Date.now() + AUTH_TIMEOUT_MS;
    return !!isAuthorized;
  } catch (e) {
    console.error("[logins] reauth failed:", e);
    return false;
  }
}

/* ------------------------------------------------------------ data */

async function loadLogins(): Promise<VanillaLogin[]> {
  try {
    const list = await Services.logins.getAllLogins();
    return list.map((l) => lazy.LoginHelper.loginToVanillaObject(l));
  } catch (e) {
    console.error("[logins] getAllLogins failed:", e);
    return [];
  }
}

/** Firefox Monitor breach and vulnerable-password alerts, by login guid. */
async function loadAlerts(): Promise<Set<string>> {
  try {
    const live = await Services.logins.getAllLogins();
    const [breaches, vulnerable] = await Promise.all([
      lazy.LoginBreaches.getPotentialBreachesByLoginGUID(live),
      lazy.LoginBreaches.getPotentiallyVulnerablePasswordsByLoginGUID(live),
    ]);
    return new Set([...breaches.keys(), ...vulnerable.keys()]);
  } catch (e) {
    console.error("[logins] alert data failed:", e);
    return new Set();
  }
}

/** The live nsILoginInfo for a guid (remove and modify need it). */
async function findLoginByGuid(guid: string): Promise<MozLoginInfo | null> {
  const list = await Services.logins.getAllLogins();
  return list.find((l) => l.guid === guid) ?? null;
}

async function deleteLogins(guids: string[]): Promise<void> {
  for (const guid of guids) {
    try {
      const login = await findLoginByGuid(guid);
      if (login) await Services.logins.removeLoginAsync(login);
    } catch (e) {
      console.error("[logins] remove failed for", guid, e);
    }
  }
}

/** Add a login, or replace the one with `guid`. Needs an origin and a password. */
async function saveLogin(guid: string | null, origin: string, username: string, password: string): Promise<void> {
  try {
    if (guid) {
      const old = await findLoginByGuid(guid);
      if (old) {
        const updated = lazy.LoginHelper.vanillaObjectToLogin({
          ...lazy.LoginHelper.loginToVanillaObject(old),
          origin,
          username,
          password,
          timePasswordChanged: Date.now(),
        });
        await Services.logins.modifyLoginAsync(old, updated);
      }
    } else {
      const login = Cc["@mozilla.org/login-manager/loginInfo;1"].createInstance<MozLoginInfo>(Ci.nsILoginInfo);
      login.init(origin, null, null, username, password, "", "");
      await Services.logins.addLoginAsync(login);
    }
  } catch (e) {
    console.error("[logins] save failed:", e);
  }
}

/* ------------------------------------------------------------ sort / filter */

function matchesAge(l: VanillaLogin, filter: AgeFilter, alerts: Set<string> | null): boolean {
  switch (filter) {
    case "alerts":
      return alerts?.has(l.guid) ?? false;
    case "never-used":
      return (l.timesUsed ?? 0) === 0;
    case "stale-365":
      return Date.now() - (l.timeLastUsed ?? l.timeCreated ?? 0) > 365 * DAY_MS;
    default:
      return true;
  }
}

function compare(a: VanillaLogin, b: VanillaLogin, key: SortKey): number {
  const dir = key === "origin" || key === "username" ? 1 : -1;
  const av = a[key] ?? "";
  const bv = b[key] ?? "";
  if (typeof av === "string") {
    const x = av.toLowerCase();
    const y = String(bv).toLowerCase();
    return x < y ? -dir : x > y ? dir : 0;
  }
  return (av - (bv as number)) * dir;
}

function filterLogins(
  all: VanillaLogin[],
  query: string,
  sort: SortKey,
  filter: AgeFilter,
  alerts: Set<string> | null,
): VanillaLogin[] {
  const q = query.trim().toLowerCase();
  return all
    .filter((l) => matchesAge(l, filter, alerts) && (!q || `${l.origin} ${l.username}`.toLowerCase().includes(q)))
    .sort((a, b) => compare(a, b, sort));
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).host || origin;
  } catch {
    return origin;
  }
}

const fmtDate = (ms?: number) => (ms ? new Date(ms).toLocaleDateString() : "—");

/* ------------------------------------------------------------ export */

function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replaceAll("&", "\u0026amp;")
    .replaceAll("<", "\u0026lt;")
    .replaceAll(">", "\u0026gt;")
    .replaceAll('"', "\u0026quot;");
}

const EXPORT_COLUMNS = [
  "origin",
  "username",
  "password",
  "httpRealm",
  "formActionOrigin",
  "guid",
  "timeCreated",
  "timeLastUsed",
  "timePasswordChanged",
  "timesUsed",
] as const;

const toJSON = (vanilla: object[]) => JSON.stringify({ version: 1, logins: vanilla }, null, 2);

function toHTML(vanilla: VanillaLogin[]): string {
  const rows = vanilla
    .map(
      (l) => `<tr>
  <td><a href="${escapeHtml(l.origin)}">${escapeHtml(hostOf(l.origin))}</a></td>
  <td>${escapeHtml(l.origin)}</td>
  <td>${escapeHtml(l.username)}</td>
  <td><code>${escapeHtml(l.password)}</code></td>
  <td>${fmtDate(l.timeCreated)}</td>
  <td>${fmtDate(l.timeLastUsed)}</td>
  <td>${l.timesUsed ?? 0}</td>
</tr>`,
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/>
<meta name="color-scheme" content="light dark"/>
<title>Exported logins — ${new Date().toISOString()}</title>
<style>
  body{font:14px/1.5 system-ui,sans-serif;margin:2rem;color:CanvasText;background:Canvas}
  h1{font-size:1.3rem}
  .warn{color:#b3261e;font-weight:600}
  table{border-collapse:collapse;width:100%}
  th,td{border:1px solid #8884;padding:.4rem .6rem;text-align:left;vertical-align:top}
  th{background:color-mix(in srgb,CanvasText 8%,Canvas)}
  td code{word-break:break-all}
</style></head><body>
<h1>Exported logins</h1>
<p class="warn">This file contains your passwords in plain text. Store it somewhere safe and delete it when done.</p>
<p>${vanilla.length} logins · exported ${new Date().toLocaleString()}</p>
<table>
<thead><tr><th>Site</th><th>URL</th><th>Username</th><th>Password</th><th>Created</th><th>Last used</th><th>Used</th></tr></thead>
<tbody>
${rows}
</tbody></table>
</body></html>
`;
}

function newPicker(title: string, mode: number): MozFilePicker {
  const win = getChromeWindow() as (MozChromeWindow & { browsingContext?: unknown }) | null;
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance<MozFilePicker>(Ci.nsIFilePicker);
  fp.init(win?.browsingContext ?? window.browsingContext, title, mode);
  return fp;
}

async function pickSavePath(defaultName: string, filterLabel: string, ext: string): Promise<string | null> {
  const fp = newPicker("Export logins", FP().modeSave);
  fp.defaultString = defaultName;
  fp.appendFilter(filterLabel, `*.${ext}`);
  const result = await new Promise<number>((resolve) => fp.open(resolve));
  if (result !== FP().returnOK && result !== FP().returnReplace) return null;
  let path = fp.file.path;
  if (!path.toLowerCase().endsWith(`.${ext}`)) path += `.${ext}`;
  return path;
}

/** Export all logins, or only `guids`. Requires re-auth. */
async function exportLogins(format: ExportFormat, guids: string[] | null = null): Promise<void> {
  if (!(await requireAuth())) return;
  const all = await loadLogins();
  const chosen = guids ? all.filter((l) => guids.includes(l.guid)) : all;
  if (!chosen.length) return;
  if (format === "csv") {
    // Firefox's own exporter keeps import compatibility.
    const path = await pickSavePath("logins.csv", "CSV", "csv");
    if (!path) return;
    const real: MozLoginInfo[] = [];
    for (const l of chosen) {
      const r = await findLoginByGuid(l.guid);
      if (r) real.push(r);
    }
    await lazy.LoginExport.exportAsCSV(path, real);
  } else if (format === "json") {
    const path = await pickSavePath("logins.json", "JSON", "json");
    if (!path) return;
    const vanilla = chosen.map((l) => Object.fromEntries(EXPORT_COLUMNS.map((c) => [c, l[c]])));
    await IOUtils.writeUTF8(path, toJSON(vanilla), { tmpPath: path + ".tmp" });
  } else {
    const path = await pickSavePath("logins.html", "HTML", "html");
    if (!path) return;
    await IOUtils.writeUTF8(path, toHTML(chosen), { tmpPath: path + ".tmp" });
  }
}

/* ------------------------------------------------------------ import */

/** Pick a CSV or JSON file and import it. Resolves false when the picker was cancelled. */
async function importLogins(): Promise<boolean> {
  const fp = newPicker("Import logins", FP().modeOpen);
  fp.appendFilter("Logins (CSV / JSON)", "*.csv;*.json");
  fp.appendFilter("CSV", "*.csv");
  fp.appendFilter("JSON", "*.json");
  const result = await new Promise<number>((resolve) => fp.open(resolve));
  if (result !== FP().returnOK) return false;
  const path = fp.file.path;
  try {
    if (path.toLowerCase().endsWith(".json")) {
      const data = JSON.parse(await IOUtils.readUTF8(path));
      const arr: Record<string, any>[] = Array.isArray(data) ? data : (data.logins ?? []);
      const now = Date.now();
      const infos = arr.map((o) =>
        lazy.LoginHelper.vanillaObjectToLogin({
          origin: o.origin ?? o.url ?? "",
          formActionOrigin: o.formActionOrigin ?? null,
          httpRealm: o.httpRealm ?? null,
          username: o.username ?? "",
          password: o.password ?? "",
          usernameField: o.usernameField ?? "",
          passwordField: o.passwordField ?? "",
          guid: o.guid, // may collide; addLogins regenerates on conflict
          timeCreated: o.timeCreated ?? now,
          timeLastUsed: o.timeLastUsed ?? now,
          timePasswordChanged: o.timePasswordChanged ?? now,
          timesUsed: o.timesUsed ?? 0,
        }),
      );
      await Services.logins.addLogins(infos);
    } else {
      await lazy.LoginCSVImport.importFromCSV(path);
    }
  } catch (e) {
    console.error("[logins] import failed:", e);
  }
  return true;
}

interface MenuItem {
  label: string;
  onSelect: () => unknown;
}
type Dropdown = "export" | "bulk";
interface DialogState {
  guid: string | null;
  origin: string;
  username: string;
  password: string;
}

function openUrl(url: string): void {
  const win = getChromeWindow();
  if (url && win) win.openTrustedLinkIn(url, "tab");
}

class VaporfoxLogins extends MozLitElement {
  #all: VanillaLogin[] = [];
  #loaded = false;
  #alerts: Set<string> | null = null;
  #query = "";
  #sort: SortKey = "origin";
  #filter: AgeFilter = "all";
  #selection = new Set<string>();
  /** Guids whose password is shown. */
  #revealed = new Set<string>();
  #menu: { x: number; y: number; items: MenuItem[] } | null = null;
  #dropdown: Dropdown | null = null;
  #dialog: DialogState | null = null;
  /** Set when the dialog opens: updated() copies the values into the inputs and focuses. */
  #fillDialog = false;

  // Live update when logins change elsewhere (sync, prompt-save, etc.).
  #onStorage = () => {
    this.#alerts = null;
    void this.#reload();
  };
  #onDocClick = () => {
    if (!this.#menu && !this.#dropdown) return;
    this.#menu = null;
    this.#dropdown = null;
    this.requestUpdate();
  };
  #onBlur = () => this.#hideMenu();
  #onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    this.#hideMenu();
    if (this.#dialog) this.#closeDialog();
  };

  protected createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("click", this.#onDocClick);
    document.addEventListener("keydown", this.#onKey);
    window.addEventListener("blur", this.#onBlur);
    Services.obs.addObserver(this.#onStorage, "passwordmgr-storage-changed");
    void this.#reload();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("click", this.#onDocClick);
    document.removeEventListener("keydown", this.#onKey);
    window.removeEventListener("blur", this.#onBlur);
    Services.obs.removeObserver(this.#onStorage, "passwordmgr-storage-changed");
  }

  protected updated() {
    if (this.#menu) {
      const el = this.querySelector<HTMLElement>("#context-menu");
      if (el) {
        const { x, y } = this.#menu;
        const rect = el.getBoundingClientRect();
        el.style.left = `${Math.max(4, Math.min(x, window.innerWidth - rect.width - 8))}px`;
        el.style.top = `${Math.max(4, Math.min(y, window.innerHeight - rect.height - 8))}px`;
      }
    }
    if (this.#fillDialog && this.#dialog) {
      this.#fillDialog = false;
      const d = this.#dialog;
      const field = (id: string) => this.querySelector<HTMLInputElement>(`#${id}`)!;
      field("f-origin").value = d.origin;
      field("f-username").value = d.username;
      field("f-password").value = d.password;
      field("f-password").type = "password";
      field("f-origin").focus();
    }
  }

  /* ------------------------------------------------------------ state */

  async #reload() {
    this.#all = await loadLogins();
    this.#loaded = true;
    this.requestUpdate();
  }

  #filtered(): VanillaLogin[] {
    return filterLogins(this.#all, this.#query, this.#sort, this.#filter, this.#alerts);
  }

  #setSelected(guid: string, on: boolean) {
    if (on) this.#selection.add(guid);
    else this.#selection.delete(guid);
    this.requestUpdate();
  }

  async #delete(guids: string[]) {
    if (!guids.length) return;
    await deleteLogins(guids);
    for (const g of guids) {
      this.#selection.delete(g);
      this.#revealed.delete(g);
    }
    await this.#reload();
  }

  #hideMenu() {
    if (!this.#menu) return;
    this.#menu = null;
    this.requestUpdate();
  }

  #openDialog(login: VanillaLogin | null = null) {
    this.#dialog = {
      guid: login?.guid ?? null,
      origin: login?.origin ?? "",
      username: login?.username ?? "",
      password: login?.password ?? "",
    };
    this.#fillDialog = true;
    this.requestUpdate();
  }

  #closeDialog() {
    this.#dialog = null;
    this.requestUpdate();
  }

  async #saveDialog() {
    const d = this.#dialog;
    if (!d) return;
    const value = (id: string) => this.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "";
    const origin = value("f-origin").trim();
    const username = value("f-username");
    const password = value("f-password");
    if (!origin || !password) return;
    await saveLogin(d.guid, origin, username, password);
    this.#closeDialog();
    await this.#reload();
  }

  async #toggleReveal(guid: string) {
    if (this.#revealed.has(guid)) {
      this.#revealed.delete(guid);
      this.requestUpdate();
    } else if (await requireAuth()) {
      this.#revealed.add(guid);
      this.requestUpdate();
    }
  }

  async #changeFilter(select: HTMLSelectElement) {
    const next = select.value as AgeFilter;
    if (next === "alerts" && !this.#alerts && !(await requireAuth())) {
      select.value = this.#filter;
      return;
    }
    this.#filter = next;
    if (next === "alerts" && !this.#alerts) this.#alerts = await loadAlerts();
    this.requestUpdate();
  }

  #rowMenu(l: VanillaLogin): MenuItem[] {
    return [
      { label: "Copy username", onSelect: () => copyToClipboard(l.username) },
      {
        label: "Copy password",
        onSelect: async () => {
          if (await requireAuth()) copyToClipboard(l.password);
        },
      },
      { label: "Open site", onSelect: () => openUrl(l.origin) },
      { label: "Edit…", onSelect: () => this.#openDialog(l) },
      { label: "Delete", onSelect: () => this.#delete([l.guid]) },
    ];
  }

  /* ------------------------------------------------------------ render */

  render() {
    const filtered = this.#filtered();
    return html`
      <header class="page-header">
        <h1 class="page-title">Logins & Passwords</h1>
        <input
          id="logins-search"
          class="search-input"
          type="search"
          placeholder="Search logins…"
          aria-label="Search logins"
          autocomplete="off"
          spellcheck="false"
          @input=${(e: Event) => {
            this.#query = (e.target as HTMLInputElement).value;
            this.requestUpdate();
          }}
        />
      </header>
      ${this.#renderToolbar()} ${this.#renderBulkbar(filtered)}
      <main class="panels">
        <section class="panel" role="tabpanel">
          <ul class="rows" id="rows">
            ${filtered.map((l) => this.#renderRow(l))}
          </ul>
          <p class="empty" id="empty" ?hidden=${!this.#loaded || filtered.length > 0}>No logins match.</p>
        </section>
      </main>
      ${this.#renderContextMenu()} ${this.#renderDialog()}
    `;
  }

  #renderToolbar() {
    return html`<div class="toolbar" role="toolbar" aria-label="Logins actions">
      <select
        id="sort"
        class="sort-select"
        aria-label="Sort logins"
        .value=${this.#sort}
        @change=${(e: Event) => {
          this.#sort = (e.target as HTMLSelectElement).value as SortKey;
          this.requestUpdate();
        }}
      >
        ${SORTS.map(([v, label]) => html`<option value=${v} ?selected=${v === this.#sort}>${label}</option>`)}
      </select>
      <select
        id="age-filter"
        class="sort-select"
        aria-label="Filter logins"
        .value=${this.#filter}
        @change=${(e: Event) => this.#changeFilter(e.target as HTMLSelectElement)}
      >
        ${FILTERS.map(([v, label]) => html`<option value=${v} ?selected=${v === this.#filter}>${label}</option>`)}
      </select>
      <span class="toolbar-spacer"></span>
      <button
        class="tool-btn"
        id="import-btn"
        type="button"
        @click=${async () => {
          if (await importLogins()) await this.#reload();
        }}
      >
        Import…
      </button>
      <div class="menu-wrap">
        <button
          class="tool-btn"
          id="export-btn"
          type="button"
          aria-haspopup="true"
          @click=${(e: Event) => this.#toggleDropdown(e, "export")}
        >
          Export ▾
        </button>
        ${this.#renderFormats("export-menu", "export", (f) => `Export as ${f.toUpperCase()}…`)}
      </div>
      <button class="tool-btn" id="add-btn" type="button" @click=${() => this.#openDialog()}>Add login…</button>
    </div>`;
  }

  #toggleDropdown(e: Event, which: Dropdown) {
    e.stopPropagation();
    this.#dropdown = this.#dropdown === which ? null : which;
    this.requestUpdate();
  }

  #renderFormats(id: string, which: Dropdown, label: (f: ExportFormat) => string) {
    return html`<div class="menu" id=${id} role="menu" ?hidden=${this.#dropdown !== which}>
      ${FORMATS.map(
        (f) => html`<button
          class="menu-item"
          data-format=${f}
          type="button"
          @click=${() => {
            this.#dropdown = null;
            this.requestUpdate();
            void exportLogins(f, which === "bulk" ? [...this.#selection] : null);
          }}
        >
          ${label(f)}
        </button>`,
      )}
    </div>`;
  }

  #renderBulkbar(filtered: VanillaLogin[]) {
    const n = this.#selection.size;
    const keys = filtered.map((l) => l.guid);
    const all = keys.length > 0 && keys.every((k) => this.#selection.has(k));
    return html`<div class="bulkbar" id="bulkbar">
      <label class="bulk-select-all">
        <input
          type="checkbox"
          id="select-all"
          .checked=${all}
          .indeterminate=${n > 0 && !all}
          @change=${(e: Event) => {
            this.#selection.clear();
            if ((e.target as HTMLInputElement).checked) for (const k of keys) this.#selection.add(k);
            this.requestUpdate();
          }}
        />
        Select all
      </label>
      <span class="bulk-count" id="bulk-count">${n} selected</span>
      <button
        class="bulk-btn"
        id="bulk-export"
        type="button"
        ?disabled=${n === 0}
        @click=${(e: Event) => this.#toggleDropdown(e, "bulk")}
      >
        Export selected ▾
      </button>
      ${this.#renderFormats("bulk-export-menu", "bulk", (f) => `${f.toUpperCase()}…`)}
      <button
        class="bulk-btn bulk-danger"
        id="bulk-delete"
        type="button"
        ?disabled=${n === 0}
        @click=${() => this.#delete([...this.#selection])}
      >
        Delete selected
      </button>
      <button
        class="bulk-btn"
        id="bulk-clear"
        type="button"
        ?disabled=${n === 0}
        @click=${() => {
          this.#selection.clear();
          this.requestUpdate();
        }}
      >
        Clear
      </button>
    </div>`;
  }

  #rowBtn(text: string, title: string, run: () => unknown, danger = false) {
    return html`<button
      class=${danger ? "row-btn row-danger" : "row-btn"}
      type="button"
      title=${title}
      @click=${(e: Event) => {
        e.stopPropagation();
        run();
      }}
    >
      ${text}
    </button>`;
  }

  #renderRow(l: VanillaLogin) {
    const selected = this.#selection.has(l.guid);
    const revealed = this.#revealed.has(l.guid);
    return html`<li
      class="row"
      data-key=${l.guid}
      data-text=${`${l.origin} ${l.username}`.toLowerCase()}
      @click=${(e: MouseEvent) => {
        if ((e.target as Element).closest("button, input")) return;
        this.#setSelected(l.guid, !selected);
      }}
      @contextmenu=${(e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        this.#menu = { x: e.clientX, y: e.clientY, items: this.#rowMenu(l) };
        this.requestUpdate();
      }}
    >
      <input
        type="checkbox"
        class="row-check"
        .checked=${selected}
        @change=${(e: Event) => this.#setSelected(l.guid, (e.target as HTMLInputElement).checked)}
      />
      <img class="row-icon" alt="" src=${FALLBACK_ICON} />
      <div class="row-main">
        <div class="row-top">
          <span class="row-title">${hostOf(l.origin)}</span>
          <span class="row-user">${l.username || "(no username)"}</span>
        </div>
        <div class="row-password">${revealed ? l.password : MASK}</div>
        <div class="row-meta">
          ${`last used ${fmtDate(l.timeLastUsed)} · used ${l.timesUsed ?? 0}×` +
          ` · created ${fmtDate(l.timeCreated)} · changed ${fmtDate(l.timePasswordChanged)}`}
        </div>
      </div>
      <div class="row-actions">
        ${this.#rowBtn(revealed ? "Hide" : "Show", "Show/hide password (requires sign-in)", () =>
          this.#toggleReveal(l.guid),
        )}
        ${this.#rowBtn("Copy", "Copy password (requires sign-in)", async () => {
          if (await requireAuth()) copyToClipboard(l.password);
        })}
        ${this.#rowBtn("Edit", "Edit this login", () => this.#openDialog(l))}
        ${this.#rowBtn("Delete", "Delete this login", () => this.#delete([l.guid]), true)}
      </div>
    </li>`;
  }

  #renderContextMenu() {
    const m = this.#menu;
    return html`<div id="context-menu" class="context-menu" role="menu" ?hidden=${!m}>
      ${(m?.items ?? []).map(
        (item) => html`<button
          class="context-menu-item"
          type="button"
          @click=${() => {
            this.#hideMenu();
            item.onSelect();
          }}
        >
          ${item.label}
        </button>`,
      )}
    </div>`;
  }

  #renderDialog() {
    const d = this.#dialog;
    return html`<div
      class="dialog-backdrop"
      id="dialog-backdrop"
      ?hidden=${!d}
      @click=${(e: Event) => {
        if (e.target === e.currentTarget) this.#closeDialog();
      }}
    >
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <h2 id="dialog-title" class="dialog-title">${d?.guid ? "Edit login" : "Add login"}</h2>
        <label class="field">
          <span class="field-label">Website address</span>
          <input class="field-input" id="f-origin" type="text" placeholder="https://example.com" />
        </label>
        <label class="field">
          <span class="field-label">Username</span>
          <input class="field-input" id="f-username" type="text" autocomplete="off" />
        </label>
        <label class="field">
          <span class="field-label">Password</span>
          <input class="field-input" id="f-password" type="password" autocomplete="new-password" />
        </label>
        <div class="dialog-actions">
          <button class="tool-btn" id="dialog-cancel" type="button" @click=${() => this.#closeDialog()}>
            Cancel
          </button>
          <button class="tool-btn tool-primary" id="dialog-save" type="button" @click=${() => this.#saveDialog()}>
            Save
          </button>
        </div>
      </div>
    </div>`;
  }
}

customElements.define("vaporfox-logins", VaporfoxLogins);
