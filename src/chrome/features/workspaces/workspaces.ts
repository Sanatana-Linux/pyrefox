// Workspaces: five named workspaces, per-window, persisted via SessionStore tab
// values and prefs. Port of aph-browser/aph's branding/src/workspaces/ (MPL-2.0);
// see README.md for scope and omissions.
//
// This is the feature entry point. The real logic lives in:
//   state.ts      - prefs, tab tags, names/icons, bindings, routes
//   controller.ts - switching, visibility, lifecycle, routing, public API
//   keys.ts       - Alt+1..5, cycle, send, Ctrl+Alt+T, bound Ctrl+T
//   menu.ts       - tab context menu "Move Tab to Workspace"
//   pill.ts       - sidebar shadow-root pill + popup above More Tools
import type { Feature } from "../../feature";
import { setWorkspacesApi } from "./api";
import { WorkspaceController } from "./controller";
import { installWorkspaceKeys } from "./keys";
import { installMoveMenu } from "./menu";
import { installWorkspacePill } from "./pill";

const PREF = "pyrefox.workspaces.enabled";

export const workspaces: Feature = {
  name: "workspaces",
  init(win) {
    if (!Services.prefs.getBoolPref(PREF, true)) return;

    const ctl = new WorkspaceController(win);
    const cleanups: Array<() => void> = [];

    try {
      ctl.init();
      setWorkspacesApi(win, ctl.api());
      cleanups.push(() => setWorkspacesApi(win, undefined));

      cleanups.push(installWorkspaceKeys(win, ctl));
      cleanups.push(installMoveMenu(win, ctl));
      cleanups.push(installWorkspacePill(win, ctl));
      cleanups.push(() => ctl.destroy());
    } catch (e) {
      // Tear down whatever partially started so a broken window doesn't leak.
      for (const fn of cleanups.splice(0).reverse()) {
        try {
          fn();
        } catch {
          /* ignore */
        }
      }
      console.error("[pyrefox] workspaces: init failed:", e);
      return;
    }

    win.addEventListener(
      "unload",
      () => {
        for (const fn of cleanups.splice(0).reverse()) {
          try {
            fn();
          } catch (e) {
            console.warn("[pyrefox] workspaces: cleanup failed:", e);
          }
        }
      },
      { once: true },
    );
  },
};
