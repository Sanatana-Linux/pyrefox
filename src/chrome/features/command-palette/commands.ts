// Command rows for the current tab and window. Port of commands() and
// tabActions() in aph-browser/aph's branding/src/palette/40-items.js
// (MPL-2.0); see README.md.
//
// Scope is deliberately smaller than the original: archive, unload, split
// view, theme presets, domain-route management and the Aph settings view are
// not ported (see README.md). What remains are rows that act on the current
// tab or window with APIs Firefox already guarantees.
//
// Changes from the original: every row is built from one `row()` helper so the
// section and icon are never forgotten, clipboard access goes through
// nsIClipboardHelper only (the navigator.clipboard fallback cannot work in a
// chrome window without a focused content document), and rows whose action is
// unavailable are omitted rather than listed as no-ops.
import { workspacesApi } from "../workspaces/api";
import { KIND_ICONS, type PaletteItem } from "./types";

// MozTab (src/types/gecko.d.ts) already declares label, pinned, muted,
// toggleMuteAudio and linkedBrowser.
interface CommandTab extends MozTab {
  closing?: boolean;
}

interface CommandWindow extends Window {
  // SessionStore has no global declaration; it is a window property, the same
  // way open-link-in-unloaded-tab.ts reaches it.
  SessionStore?: { undoCloseTab(win: Window, index: number): void };
  gBrowser?: {
    tabs?: ArrayLike<CommandTab>;
    selectedTab?: CommandTab | null;
    addTrustedTab?(url: string): MozTab;
    removeTab?(tab: MozTab, opts?: object): void;
    removeCurrentTab?(): void;
    duplicateTab?(tab: MozTab): void;
    pinTab?(tab: MozTab): void;
    unpinTab?(tab: MozTab): void;
    discardBrowser?(tab: MozTab): boolean;
  } | null;
}

interface ClipboardHelper {
  copyString(text: string): void;
}

function copyToClipboard(text: string): void {
  if (!text) return;
  try {
    const helper = Cc["@mozilla.org/widget/clipboardhelper;1"].getService(
      Ci.nsIClipboardHelper,
    ) as unknown as ClipboardHelper;
    helper.copyString(text);
  } catch (e) {
    console.warn("[pyrefox] commandPalette: clipboard copy failed:", e);
  }
}

// Tracking parameters worth dropping from a URL before it is shared.
const TRACKING_PARAM = /^(utm_|mc_|_hs|ref_|sc_)|^(fbclid|gclid|gclsrc|dclid|msclkid|igshid|si|ref)$/i;

export function cleanURL(url: string): string {
  if (!url) return url;
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAM.test(key)) u.searchParams.delete(key);
    }
    // URL keeps a bare "?" once the last parameter is gone.
    return u.toString().replace(/\?(?=#|$)/, "");
  } catch {
    return url;
  }
}

export function markdownLink(title: string, url: string): string {
  return `[${(title || "Untitled").replace(/[[\]]/g, (c) => `\\${c}`)}](${url})`;
}

const row = (item: PaletteItem): PaletteItem => ({
  kind: "command",
  section: "Commands",
  icon: KIND_ICONS.command,
  ...item,
});

const action = (item: PaletteItem): PaletteItem => ({
  ...row(item),
  kind: "action",
  icon: item.icon ?? KIND_ICONS.action,
});

// Rows that act on the window rather than one tab.
function windowRows(win: Window): PaletteItem[] {
  const gBrowser = (win as CommandWindow).gBrowser;
  const api = workspacesApi(win);
  const out: PaletteItem[] = [
    row({
      title: "New Tab",
      hint: "Ctrl+T",
      sub: api ? "Opens in the current workspace's container" : undefined,
      run: () =>
        api ? api.openBoundTab("about:newtab") : void gBrowser?.addTrustedTab?.("about:newtab"),
    }),
  ];

  if (api) {
    out.push(
      row({
        title: "New Temp Container Tab",
        hint: "Ctrl+Alt+T",
        sub: "Disposable container, discarded when the tab closes",
        run: () => api.openTempTab("about:newtab"),
      }),
    );
  }

  out.push(
    row({
      title: "Close Current Tab",
      hint: "Ctrl+W",
      run: () => gBrowser?.removeCurrentTab?.(),
    }),
    row({
      title: "Reopen Closed Tab",
      hint: "Ctrl+Shift+T",
      run: () => {
        try {
          (win as CommandWindow).SessionStore?.undoCloseTab(win, 0);
        } catch (e) {
          console.warn("[pyrefox] commandPalette: undoCloseTab failed:", e);
        }
      },
    }),
  );
  return out;
}

// Rows that act on the selected tab. Each one is omitted when the API it needs
// is missing, so no row in the list is ever a no-op.
function tabRows(win: Window): PaletteItem[] {
  const gBrowser = (win as CommandWindow).gBrowser;
  const tab = gBrowser?.selectedTab;
  if (!tab) return [];

  const url = tab.linkedBrowser?.currentURI?.spec ?? "";
  const title = tab.label || url || "Untitled";
  const out: PaletteItem[] = [];

  if (/^https?:\/\//i.test(url)) {
    out.push(
      action({ title: "Copy URL", sub: url, run: () => copyToClipboard(url) }),
      action({
        title: "Copy URL as Markdown",
        sub: markdownLink(title, url),
        run: () => copyToClipboard(markdownLink(title, url)),
      }),
      action({
        title: "Copy Clean URL",
        sub: "Strips utm_*, fbclid, gclid and other tracking parameters",
        run: () => copyToClipboard(cleanURL(url)),
      }),
    );
  }

  const pinned = !!tab.pinned;
  if (pinned ? gBrowser?.unpinTab : gBrowser?.pinTab) {
    out.push(
      action({
        title: pinned ? "Unpin Tab" : "Pin Tab",
        sub: pinned ? "Returns the tab to the normal strip" : "Pinned tabs show in every workspace",
        run: () => (pinned ? gBrowser?.unpinTab?.(tab) : gBrowser?.pinTab?.(tab)),
      }),
    );
  }

  const muted = !!tab.muted;
  if (typeof tab.toggleMuteAudio === "function") {
    out.push(
      action({
        title: muted ? "Unmute Tab" : "Mute Tab",
        sub: muted ? "Restores audio for this tab" : "Silences this tab",
        run: () => tab.toggleMuteAudio?.(),
      }),
    );
  }

  if (gBrowser?.duplicateTab) {
    out.push(action({ title: "Duplicate Current Tab", run: () => gBrowser.duplicateTab?.(tab) }));
  }

  if (gBrowser?.discardBrowser) {
    out.push(
      action({
        title: "Unload Current Tab",
        sub: "Discards the tab to free memory, selecting it reloads",
        run: () => gBrowser.discardBrowser?.(tab),
      }),
    );
  }

  // Only offered when it would actually close something.
  const others = Array.from(gBrowser?.tabs ?? []).filter(
    (t) => t !== tab && !t.closing && !t.pinned,
  );
  if (others.length && gBrowser?.removeTab) {
    out.push(
      action({
        title: `Close Other Tabs (${others.length})`,
        sub: "Keeps the current and pinned tabs",
        run: () => {
          for (const t of others) gBrowser.removeTab?.(t, { animate: false });
        },
      }),
    );
  }

  return out;
}

export function commandRows(win: Window): PaletteItem[] {
  return [...windowRows(win), ...tabRows(win)];
}
