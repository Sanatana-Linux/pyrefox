import { debugLog } from "./utils/log";
import { SidebarControllers } from "./sidebar_controllers";
import { SidebarElements } from "./sidebar_elements";
import { SidebarSettings } from "./settings/settings";
import { WebPanelsSettings, WebPanelsState } from "./settings/web_panels_settings";
import { isPopupWindow } from "./utils/windows";
export class SidebarInjector {
  /**
   *
   * @returns {boolean}
   */
  static inject() {
    if (isPopupWindow()) {
      debugLog("Failed to load second sidebar because window is popup");
      return false;
    }

    debugLog("Loading sidebar settings...");
    const sidebarSettings = SidebarSettings.load();

    debugLog("Loading web panel settings...");
    const webPanelsSettings = WebPanelsSettings.load(
      sidebarSettings.position,
      sidebarSettings.defaultFloatingOffset,
    );

    debugLog("Loading web panel state...");
    const webPanelsState = WebPanelsState.load();

    debugLog("Elements creation...");
    SidebarElements.create();

    debugLog("Building controllers...");
    SidebarControllers.create();

    debugLog("Applying settings...");
    SidebarControllers.sidebarController.loadSettings(sidebarSettings);
    SidebarControllers.webPanelsController.loadSettingsAndState(
      webPanelsSettings,
      webPanelsState,
    );

    debugLog("Second Sidebar loaded");
    return true;
  }
}
