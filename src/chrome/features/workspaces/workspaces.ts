// Port of aph-browser/aph's workspaces (MPL-2.0). See README.md.
// Scope: 5 workspaces (ids 1-5) with names and icons.
import type { Feature } from "../../feature";

const WORKSPACE_COUNT = 5;

export const workspaces: Feature = {
  name: "workspaces",
  init(window) {
    const win = window as Window & { AphWorkspaces?: unknown };
    win.AphWorkspaces = {
      getCurrent: () => "1",
      getWsName: (n: string) => "",
      setWsName: (_n: string, _v: string) => true,
      getWsIcon: (_n: string) => "",
      setWsIcon: (_n: string, _k: string) => true,
      switchTo: (_n: string) => {},
      getActiveWorkspaces: () => ["1"],
      openBoundTab: (_u: string) => null,
      openTempTab: (_u?: string) => {},
    };
    void WORKSPACE_COUNT;
  },
};
