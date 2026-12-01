import { SidebarEvents, sendEvents } from "./events";

import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

export class SidebarMainSettingsController {
  constructor() {
    this.#setupListeners();
  }

  #setupListeners() {
    elements().sidebarMainPopupSettings.listenChanges({
      position: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_POSITION, { value }),
      padding: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_PADDING, { value }),
      newWebPanelPosition: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_NEW_WEB_PANEL_POSITION, {
          value,
        }),
      defaultFloatingOffset: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_DEFAULT_FLOATING_OFFSET, {
          value,
        }),
      autoHideBackButton: (value: boolean) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_AUTO_HIDE_BACK_BUTTON, { value }),
      autoHideForwardButton: (value: boolean) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_AUTO_HIDE_FORWARD_BUTTON, {
          value,
        }),
      enableSidebarBoxHint: (value: boolean) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_ENABLE_BOX_HINT, { value }),
      containerBorder: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_CONTAINER_BORDER, { value }),
      tooltip: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_TOOLTIP, { value }),
      tooltipFullUrl: (value: boolean) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_TOOLTIP_FULL_URL, { value }),
      visibility: (
        autoHideSidebar: boolean,
        autoHideSidebarBehavior: string,
        sidebarWidgetHideWebPanel: boolean,
        sidebarWidgetShortcut: string,
      ) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_VISIBILITY, {
          autoHideSidebar,
          autoHideSidebarBehavior,
          sidebarWidgetHideWebPanel,
          sidebarWidgetShortcut,
        }),
      lastWebPanelShortcut: (value: string) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_LAST_WEB_PANEL_SHORTCUT, {
          value,
        }),
      hideSidebarAnimated: (value: boolean) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_AUTO_HIDE_ANIMATED, { value }),
      hideToolbarAnimated: (value: boolean) =>
        sendEvents(SidebarEvents.EDIT_SIDEBAR_TOOLBAR_AUTO_HIDE_ANIMATED, {
          value,
        }),
    });

    elements().sidebarMainPopupSettings.listenCancelButtonClick(() =>
      elements().sidebarMainPopupSettings.hidePopup(),
    );

    elements().sidebarMainPopupSettings.listenSaveButtonClick(() => {
      controllers().sidebarController.saveSettings();
      elements().sidebarMainPopupSettings.hidePopup();
    });
  }

  openPopup(screenX: number, screenY: number): void {
    elements().sidebarMainPopupSettings.openPopupAtScreen(
      screenX,
      screenY,
      controllers().sidebarController.dumpSettings(),
    );
  }
}
