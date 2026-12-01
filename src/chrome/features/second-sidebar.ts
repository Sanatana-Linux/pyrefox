// Port of the theme's JS/second_sidebar.uc.mjs: the Vivaldi/Floorp-style web
// panels sidebar. The modules live in src/chrome/second-sidebar/.
//
// Changes from the theme:
// - CustomizeModePatcher is gone. patches/0003 makes the same change in
//   CustomizeMode.sys.mjs at build time.
// - Startup waits on browser-delayed-startup-finished instead of UC_API.
// - The theme's unload cleanup called SidebarControllers without importing it
//   and threw a ReferenceError. Cleanup is now registered only in windows
//   where the sidebar was injected.
import type { Feature } from "../feature";
import { BrowserElements } from "../second-sidebar/browser_elements";
import { ContextualIdentityServiceWrapper } from "../second-sidebar/wrappers/services";
import { SidebarControllers } from "../second-sidebar/sidebar_controllers";
import { SidebarDecorator } from "../second-sidebar/sidebar_decorator";
import { SidebarInjector } from "../second-sidebar/sidebar_injector";

const DELAYED_STARTUP_TOPIC = "browser-delayed-startup-finished";

interface StartupWindow extends Window {
  gBrowserInit?: { delayedStartupFinished?: boolean };
}

function run(win: Window): void {
  // The web-panels child windows load browser.xhtml too; they get no sidebar.
  if (BrowserElements.root.hasClass("sb2-webpanels-window")) return;
  ContextualIdentityServiceWrapper.ensureDataReady();
  if (SidebarInjector.inject()) {
    SidebarDecorator.decorate();
    win.addEventListener("unload", () => SidebarControllers.destroy(), { once: true });
  }
}

export const secondSidebar: Feature = {
  name: "secondSidebar",
  init(win: Window) {
    if ((win as StartupWindow).gBrowserInit?.delayedStartupFinished) {
      run(win);
      return;
    }
    let registered = true;
    const observer: MozObserver = (subject) => {
      if (subject !== win) return;
      Services.obs.removeObserver(observer, DELAYED_STARTUP_TOPIC);
      registered = false;
      run(win);
    };
    Services.obs.addObserver(observer, DELAYED_STARTUP_TOPIC);
    win.addEventListener(
      "unload",
      () => {
        if (registered) Services.obs.removeObserver(observer, DELAYED_STARTUP_TOPIC);
      },
      { once: true },
    );
  },
};
