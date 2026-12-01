// Port of the theme's JS/shortcutCheatsheet.uc.js. A searchable panel listing
// every active shortcut: XUL <key>s in every keyset (so remapped keys show up),
// second-sidebar shortcuts from its JSON prefs, and entries registered through
// window.VaporfoxShortcuts.register() (or queued on
// window.VaporfoxShortcutsQueue before this runs). Adds a toolbar button and a
// hotkey (userchrome.shortcuts.hotkey, default Ctrl+Alt+K);
// userchrome.shortcuts.button=false turns the feature off. Moves the
// pre-rebrand "higgs-shortcut-cheatsheet" toolbar slot to the new widget once.
//
// Changes from the theme:
// - The hotkey is still a runtime <key> built from the pref, not a static
//   <key> in browser.xhtml as the parity plan said, so the pref keeps working.
// - The theme's window "browser-delayed-startup-finished" listener for the
//   legacy-slot migration never fired (it is an observer topic, not a DOM
//   event); only its 1.5 s timer did the work, and that is what remains.
// - Pending timers and the delayed-startup observer are cleared on unload.
import type { Feature } from "../feature";
import {
  COMMAND_LABEL_FALLBACKS,
  KEY_OVERRIDES,
  categoryFor,
  hostOf,
  parseHotkey,
  prettifyCommand,
  shortcutLabel,
} from "./shortcut-labels";

const PREF_BRANCH = "userchrome.shortcuts.";
const PREF_ENABLED = "userchrome.shortcuts.button";
const PREF_HOTKEY = "userchrome.shortcuts.hotkey";
const DEFAULT_HOTKEY = "Ctrl+Alt+K";
const WIDGET_ID = "vaporfox-shortcut-cheatsheet";
const LEGACY_WIDGET_ID = "higgs-shortcut-cheatsheet";
const PANEL_ID = "vaporfox-shortcut-cheatsheet-panel";
const KEY_ID = "vaporfox-shortcut-cheatsheet-key";
const SEARCH_ID = "vaporfox-shortcut-cheatsheet-search";
const XHTML_NS = "http://www.w3.org/1999/xhtml";

interface Entry {
  id: string;
  name: string;
  keys: string;
  category: string;
  source: string;
  invoke: (() => unknown) | null;
}
interface RegisteredEntry {
  id: string;
  name?: string;
  keys?: string;
  shortcut?: string;
  category?: string;
  source?: string;
  invoke?: () => unknown;
}
interface ShortcutsApi {
  register(entry: RegisteredEntry): void;
  unregister(id: string): void;
  list(): Entry[];
  refresh(): void;
  open(node?: Element | null): Promise<void>;
  toggle(node?: Element | null): void;
  readonly panelId: string;
  readonly keyId: string;
}
interface CUIWidget {
  provider?: unknown;
  forWindow(win: Window): { node?: (Element & { click(): void }) | null } | null;
}
interface CUIT {
  PROVIDER_API: unknown;
  AREA_NAVBAR: string;
  getWidget(id: string): CUIWidget | null;
  createWidget(spec: object): unknown;
  destroyWidget(id: string): void;
  removeWidgetFromArea(id: string): void;
  addWidgetToArea(id: string, area: string, position?: number): void;
}
interface SCWindow extends Window {
  gBrowser: TabBrowser;
  CustomizableUI?: CUIT;
  VaporfoxShortcuts?: ShortcutsApi;
  VaporfoxShortcutsQueue?: RegisteredEntry[];
}
type XULPanel = Element & {
  state: string;
  hidePopup(): void;
  openPopup(anchor: Element, position: string, x: number, y: number, ctx: boolean, attrs: boolean): void;
  openPopupAtScreen(x: number, y: number, ctx: boolean): void;
};
type HideableEl = Element & { hidden: boolean };
type SCDocument = Document & {
  createXULElement(tag: string): Element;
  l10n?: { formatValue(id: string, args?: object): Promise<string | null> } | null;
};
interface SidebarSettings {
  sidebarWidgetShortcut?: string;
  lastWebPanelShortcut?: string;
}
interface WebPanelPref {
  uuid?: string;
  url?: string;
  title?: string;
  shortcut?: string;
}

const prefOn = () => {
  try {
    return Services.prefs.getBoolPref(PREF_ENABLED, true);
  } catch {
    return true;
  }
};
function readJSONPref<T>(name: string): T | null {
  try {
    const raw = Services.prefs.getStringPref(name, "");
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function l10nArgs(el: Element): object | undefined {
  const raw = el.getAttribute("data-l10n-args");
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as object;
  } catch {
    return undefined;
  }
}
// Read the saved layout directly: CustomizableUI's placement APIs report
// nothing for an id that nothing has registered.
function legacyPlacement(): { area: string; position: number } | null {
  try {
    const state = JSON.parse(Services.prefs.getStringPref("browser.uiCustomization.state", "")) as {
      placements?: Record<string, string[] | null>;
    };
    for (const [area, ids] of Object.entries(state.placements || {})) {
      const position = (ids || []).indexOf(LEGACY_WIDGET_ID);
      if (position !== -1) return { area, position };
    }
  } catch {
    /* unparseable layout: nothing to migrate */
  }
  return null;
}

function dedupe(items: Entry[]): Entry[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.keys}|${item.name}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const shortcutCheatsheet: Feature = {
  name: "shortcutCheatsheet",
  init(window) {
    const win = window as SCWindow;
    const doc = win.document as SCDocument;
    if (doc.location.href !== "chrome://browser/content/browser.xhtml") return;

    const registry = new Map<string, RegisteredEntry>();
    const timers = new Set<number>();
    let entries: Entry[] = [];
    let visibleRows: HTMLElement[] = [];
    let panel: XULPanel | null = null;
    let searchInput: HTMLInputElement | null = null;
    let listBox: Element | null = null;
    let emptyLabel: HideableEl | null = null;
    let countLabel: Element | null = null;
    let hotkeyEl: Element | null = null;
    let refreshTimer = 0;
    let initialized = false;

    const later = (fn: () => void, ms: number) => {
      const t = win.setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const drainQueue = () => {
      for (const e of win.VaporfoxShortcutsQueue?.splice(0) ?? []) if (e?.id) registry.set(e.id, e);
    };

    /* ------------------------------------------------- binding sources */
    const resolveCommandLabels = async (): Promise<Map<string, string | null>> => {
      const labels = new Map<string, string | null>();
      const l10n = doc.l10n;
      if (!l10n?.formatValue) return labels;
      const pending: Promise<void>[] = [];
      for (const el of doc.querySelectorAll("[command][data-l10n-id], [command][label]")) {
        const command = el.getAttribute("command");
        if (!command || el.localName === "key" || labels.has(command)) continue;
        const id = el.getAttribute("data-l10n-id");
        if (id) {
          labels.set(command, null);
          pending.push(
            l10n
              .formatValue(id, l10nArgs(el))
              .then((v) => {
                if (v) labels.set(command, v);
              })
              .catch(() => {}),
          );
        } else {
          labels.set(command, el.getAttribute("label"));
        }
      }
      await Promise.all(pending);
      return labels;
    };

    const invokeKeyElement = (keyEl: Element): boolean => {
      if (!keyEl.isConnected) return false;
      const command = keyEl.getAttribute("command");
      const target = (command ? doc.getElementById(command) : keyEl) as (Element & { doCommand?(): void }) | null;
      if (!target) return false;
      if (typeof target.doCommand === "function") {
        target.doCommand();
        return true;
      }
      target.dispatchEvent(new CustomEvent("command", { bubbles: true, cancelable: true }));
      return true;
    };
    const clickWidget = (id: string | undefined): boolean => {
      if (!id) return false;
      try {
        const node =
          win.CustomizableUI?.getWidget(id)?.forWindow(win)?.node ||
          (doc.getElementById(id) as (Element & { click(): void }) | null);
        if (!node) return false;
        node.click();
        return true;
      } catch {
        return false;
      }
    };
    // Second-sidebar binds keys with a keypress listener, not a XUL <key>, so
    // replaying the keypress is its only programmatic trigger.
    const dispatchShortcut = (shortcut: string | undefined): boolean => {
      if (!shortcut) return false;
      const parts = shortcut
        .split("+")
        .map((p) => p.trim())
        .filter(Boolean);
      const key = parts.pop();
      if (!key) return false;
      const code = /^[a-z]$/i.test(key)
        ? `Key${key.toUpperCase()}`
        : /^\d$/.test(key)
          ? `Digit${key}`
          : key.length === 1
            ? key
            : key.toUpperCase();
      const has = (...names: string[]) => parts.some((p) => names.includes(p.toLowerCase()));
      doc.documentElement.dispatchEvent(
        new KeyboardEvent("keypress", {
          key,
          code,
          ctrlKey: has("ctrl"),
          altKey: has("alt"),
          shiftKey: has("shift"),
          metaKey: has("meta", "cmd"),
          bubbles: true,
          cancelable: true,
        }),
      );
      return true;
    };

    const collectKeyEntries = (labels: Map<string, string | null>): Entry[] => {
      const out: Entry[] = [];
      for (const keyEl of doc.querySelectorAll("keyset key")) {
        if ((keyEl as Element & { disabled?: boolean }).disabled || keyEl.getAttribute("disabled") === "true") continue;
        const keys = shortcutLabel(keyEl);
        if (!keys) continue;
        const command = keyEl.getAttribute("command");
        const override = KEY_OVERRIDES[keyEl.id];
        const name =
          override?.name ||
          (command ? labels.get(command) || COMMAND_LABEL_FALLBACKS[command] : null) ||
          prettifyCommand(command) ||
          keyEl.getAttribute("label") ||
          keyEl.id ||
          "Unnamed shortcut";
        out.push({
          id: `key:${keyEl.id || keys}`,
          name,
          keys,
          category: override?.category || categoryFor(command, keyEl),
          source: "firefox",
          invoke: () => invokeKeyElement(keyEl),
        });
      }
      return out;
    };
    const collectSecondSidebarEntries = (): Entry[] => {
      const out: Entry[] = [];
      const s = readJSONPref<SidebarSettings>("second-sidebar.settings") || {};
      const sidebar = (id: string, name: string, keys: string, invoke: () => unknown): Entry => ({
        id,
        name,
        keys,
        category: "Second sidebar",
        source: "second-sidebar",
        invoke,
      });
      if (s.sidebarWidgetShortcut) {
        const k = s.sidebarWidgetShortcut;
        out.push(
          sidebar("second-sidebar:widget", "Toggle second sidebar", k, () => clickWidget("sb2-collapse-button") || dispatchShortcut(k)),
        );
      }
      if (s.lastWebPanelShortcut) {
        const k = s.lastWebPanelShortcut;
        out.push(sidebar("second-sidebar:last-panel", "Switch to last web panel", k, () => dispatchShortcut(k)));
      }
      for (const p of readJSONPref<WebPanelPref[]>("second-sidebar.web-panels") || []) {
        if (!p?.shortcut) continue;
        const k = p.shortcut;
        out.push(
          sidebar(
            `second-sidebar:panel:${p.uuid}`,
            `Open web panel: ${p.title || hostOf(p.url)}`,
            k,
            () => clickWidget(p.uuid) || dispatchShortcut(k),
          ),
        );
      }
      return out;
    };
    const collectRegisteredEntries = (): Entry[] =>
      [...registry.values()].map((e) => ({
        id: e.id,
        name: e.name || e.id,
        keys: e.keys || e.shortcut || "",
        category: e.category || "Interface",
        source: e.source || "registered",
        invoke: e.invoke || null,
      }));

    // Components may queue descriptors at any time; drain on every rebuild.
    const buildEntries = async (): Promise<Entry[]> => {
      drainQueue();
      const labels = await resolveCommandLabels();
      return dedupe([...collectKeyEntries(labels), ...collectSecondSidebarEntries(), ...collectRegisteredEntries()]).sort(
        (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
      );
    };

    /* ----------------------------------------------------------- panel */
    const invokeEntry = (entry: Entry) => {
      if (!entry.invoke) return;
      try {
        panel?.hidePopup();
      } catch {
        /* noop */
      }
      // Let the panel close before the action opens its own popup or dialog.
      later(() => {
        try {
          if (entry.invoke?.() === false) console.warn(`[ShortcutCheatsheet] "${entry.name}" could not be invoked`);
        } catch (e) {
          console.error(`[ShortcutCheatsheet] "${entry.name}" failed`, e);
        }
      }, 0);
    };
    const makeLabel = (value: string, cls: string): HideableEl => {
      const l = doc.createXULElement("label") as HideableEl;
      l.className = cls;
      l.setAttribute("value", value);
      return l;
    };
    const renderList = () => {
      if (!listBox) return;
      const query = (searchInput?.value || "").trim().toLowerCase();
      listBox.textContent = "";
      visibleRows = [];
      let lastCategory: string | null = null;
      for (const entry of entries) {
        if (query && !`${entry.name} ${entry.keys} ${entry.category}`.toLowerCase().includes(query)) continue;
        if (entry.category !== lastCategory) {
          lastCategory = entry.category;
          listBox.appendChild(makeLabel(entry.category, "vaporfox-shortcut-category"));
        }
        const row = doc.createXULElement("hbox") as HTMLElement;
        row.className = "vaporfox-shortcut-row";
        row.setAttribute("tabindex", "0");
        row.setAttribute("role", "button");
        row.append(makeLabel(entry.name, "vaporfox-shortcut-name"), makeLabel(entry.keys || "—", "vaporfox-shortcut-keys"));
        row.addEventListener("click", () => invokeEntry(entry));
        row.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            invokeEntry(entry);
          }
        });
        listBox.appendChild(row);
        visibleRows.push(row);
      }
      if (emptyLabel) emptyLabel.hidden = visibleRows.length > 0;
      countLabel?.setAttribute("value", `${visibleRows.length} of ${entries.length} shortcuts`);
    };
    const moveRowFocus = (delta: number) => {
      if (!visibleRows.length) return;
      const index = visibleRows.indexOf(doc.activeElement as HTMLElement);
      const next = index < 0 ? 0 : Math.min(visibleRows.length - 1, Math.max(0, index + delta));
      visibleRows[next].focus();
    };
    const onPanelKeyDown = (e: Event) => {
      const k = (e as KeyboardEvent).key;
      if (k === "Escape") {
        panel?.hidePopup();
      } else if (k === "ArrowDown" || k === "ArrowUp") {
        e.preventDefault();
        moveRowFocus(k === "ArrowDown" ? 1 : -1);
      }
    };
    const createPanel = () => {
      if (panel) return;
      const p = doc.createXULElement("panel") as XULPanel;
      p.id = PANEL_ID;
      p.setAttribute("type", "arrow");
      p.setAttribute("orient", "vertical");
      p.setAttribute("noautofocus", "false");
      const body = doc.createXULElement("vbox");
      body.className = "vaporfox-shortcut-body";
      const input = doc.createElementNS(XHTML_NS, "input") as HTMLInputElement;
      input.id = SEARCH_ID;
      input.setAttribute("type", "search");
      input.setAttribute("placeholder", "Search shortcuts…");
      input.setAttribute("autocomplete", "off");
      input.setAttribute("spellcheck", "false");
      input.className = "vaporfox-shortcut-search";
      input.addEventListener("input", renderList);
      const scroll = doc.createXULElement("scrollbox");
      scroll.className = "vaporfox-shortcut-scroll";
      scroll.setAttribute("flex", "1");
      scroll.setAttribute("orient", "vertical");
      const list = doc.createXULElement("vbox");
      list.className = "vaporfox-shortcut-list";
      scroll.appendChild(list);
      const empty = makeLabel("No matching shortcuts", "vaporfox-shortcut-empty");
      empty.hidden = true;
      const footer = doc.createXULElement("hbox");
      footer.className = "vaporfox-shortcut-footer";
      const count = makeLabel("", "vaporfox-shortcut-count");
      footer.appendChild(count);
      body.append(input, scroll, empty, footer);
      p.appendChild(body);
      (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(p);
      p.addEventListener("keydown", onPanelKeyDown);
      p.addEventListener("popupshown", () => later(() => searchInput?.focus(), 0));
      panel = p;
      searchInput = input;
      listBox = list;
      emptyLabel = empty;
      countLabel = count;
    };
    const anchorFor = (node?: Element | null): Element =>
      node || doc.getElementById(WIDGET_ID) || doc.getElementById("nav-bar") || doc.documentElement;
    const openPanel = async (node?: Element | null) => {
      if (!prefOn()) return;
      createPanel();
      entries = await buildEntries();
      if (!panel || !prefOn()) return;
      renderList();
      if (panel.state === "open") {
        searchInput?.focus();
        return;
      }
      try {
        panel.openPopup(anchorFor(node), "bottomcenter topright", 0, 0, false, false);
      } catch {
        panel.openPopupAtScreen(0, 0, true);
      }
    };
    const togglePanel = (node?: Element | null) => {
      if (panel?.state === "open") panel.hidePopup();
      else void openPanel(node);
    };

    /* --------------------------------------------- toolbar and hotkey */
    // The saved layout may still hold the pre-rebrand id; move it once.
    const migrateLegacy = () => {
      const CUI = win.CustomizableUI;
      if (!CUI) return;
      try {
        const old = legacyPlacement();
        if (!old) return;
        CUI.removeWidgetFromArea(LEGACY_WIDGET_ID);
        CUI.addWidgetToArea(WIDGET_ID, old.area, old.position);
      } catch (e) {
        console.warn("[ShortcutCheatsheet] legacy placement migration failed", e);
      }
    };
    // The widget is app-wide: the first window creates it. Clicks route to the
    // window owning the clicked node, so it holds no closure over this window.
    const installWidget = () => {
      const CUI = win.CustomizableUI;
      if (!CUI) return;
      if (CUI.getWidget(WIDGET_ID)?.provider === CUI.PROVIDER_API) {
        later(migrateLegacy, 1500);
        return;
      }
      try {
        CUI.createWidget({
          id: WIDGET_ID,
          type: "button",
          defaultArea: CUI.AREA_NAVBAR,
          removable: true,
          label: "Shortcut cheat-sheet",
          tooltiptext: "Shortcut cheat-sheet",
          onCreated: (node: Element) => node.classList.add("vaporfox-shortcut-button"),
          onClick: (event: Event) => {
            const t = event.target as Element;
            const node = t.closest?.(`#${WIDGET_ID}`) || t;
            (node.ownerDocument?.defaultView as SCWindow | null)?.VaporfoxShortcuts?.toggle(node);
          },
        });
        later(migrateLegacy, 1500);
      } catch (e) {
        console.warn("[ShortcutCheatsheet] widget already exists", e);
      }
    };
    const removeWidget = () => {
      try {
        win.CustomizableUI?.destroyWidget(WIDGET_ID);
      } catch {
        /* noop */
      }
    };
    const installHotkey = () => {
      hotkeyEl?.remove();
      hotkeyEl = null;
      if (!prefOn()) return;
      let raw = DEFAULT_HOTKEY;
      try {
        raw = Services.prefs.getStringPref(PREF_HOTKEY, DEFAULT_HOTKEY);
      } catch {
        /* default */
      }
      const parsed = parseHotkey(raw);
      const keyset = doc.getElementById("mainKeyset") || doc.querySelector("keyset");
      if (!parsed || !keyset) return;
      const k = doc.createXULElement("key");
      k.id = KEY_ID;
      if (parsed.key) k.setAttribute("key", parsed.key);
      if (parsed.keycode) k.setAttribute("keycode", parsed.keycode);
      if (parsed.modifiers) k.setAttribute("modifiers", parsed.modifiers);
      k.addEventListener("command", () => togglePanel(doc.getElementById(WIDGET_ID)));
      keyset.appendChild(k);
      hotkeyEl = k;
    };

    /* ------------------------------------------------------- lifecycle */
    const scheduleRefresh = () => {
      if (!initialized) return;
      win.clearTimeout(refreshTimer);
      refreshTimer = win.setTimeout(async () => {
        entries = await buildEntries();
        renderList();
      }, 250);
    };
    const syncEnabled = () => {
      if (prefOn()) {
        createPanel();
        installWidget();
        installHotkey();
        return;
      }
      try {
        panel?.hidePopup();
      } catch {
        /* noop */
      }
      panel?.remove();
      panel = null;
      listBox = null;
      searchInput = null;
      emptyLabel = null;
      countLabel = null;
      removeWidget();
      hotkeyEl?.remove();
      hotkeyEl = null;
    };
    const onPref: MozObserver = () => {
      try {
        syncEnabled();
      } catch (e) {
        console.error("[ShortcutCheatsheet] pref update failed", e);
      }
    };

    win.VaporfoxShortcuts = {
      register(entry) {
        if (!entry?.id) return;
        registry.set(entry.id, entry);
        scheduleRefresh();
      },
      unregister(id) {
        registry.delete(id);
        scheduleRefresh();
      },
      list: () => entries.slice(),
      refresh: scheduleRefresh,
      open: (node) => openPanel(node),
      toggle: (node) => togglePanel(node || doc.getElementById(WIDGET_ID)),
      get panelId() {
        return PANEL_ID;
      },
      get keyId() {
        return KEY_ID;
      },
    };
    win.VaporfoxShortcutsQueue ??= [];

    const start = () => {
      drainQueue();
      initialized = true;
      if (prefOn()) {
        createPanel();
        installWidget();
        installHotkey();
      }
      void buildEntries().then((items) => {
        entries = items;
        renderList();
      });
    };
    let waiting: MozObserver | null = null;
    if (win.gBrowser?.tabContainer) {
      start();
    } else {
      waiting = (subject, topic) => {
        if (subject !== win || !win.gBrowser?.tabContainer) return;
        Services.obs.removeObserver(waiting!, topic);
        waiting = null;
        start();
      };
      Services.obs.addObserver(waiting, "browser-delayed-startup-finished");
    }
    Services.prefs.addObserver(PREF_BRANCH, onPref);

    win.addEventListener(
      "unload",
      () => {
        Services.prefs.removeObserver(PREF_BRANCH, onPref);
        if (waiting) Services.obs.removeObserver(waiting, "browser-delayed-startup-finished");
        win.clearTimeout(refreshTimer);
        for (const t of timers) win.clearTimeout(t);
        panel?.remove();
        // Keep the widget: it is shared, and destroying it here would remove
        // the button from every other window.
        hotkeyEl?.remove();
        delete win.VaporfoxShortcuts;
      },
      { once: true },
    );
  },
};
