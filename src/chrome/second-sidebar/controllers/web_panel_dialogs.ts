// Consolidated module — merged from the former controllers/*.mjs files.
import { WebPanelEvents, sendEvents } from "./events";
import { SidebarElements } from "../sidebar_elements";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;
import { WindowWrapper } from "../wrappers/window";
import { isLeftMouseButton } from "../utils/buttons";
import { SidebarControllers } from "../sidebar_controllers";
import { WebPanelController } from "./web_panel";
import { OPEN_URL_IN, openTrustedLinkInWrapper, ClipboardHelperWrapper } from "../wrappers/services";

export class WebPanelNewController {
  // Set via setNewWebPanelPosition(); `declare` emits no field, as in the theme.
  declare newWebPanelPosition: string;

  constructor() {
    elements().webPanelNewButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (isLeftMouseButton(event)) {
        this.openPopup();
      }
    });

    elements().webPanelPopupNew.listenSaveButtonClick(
      async (url, userContextId, temporary) => {
        this.createWebPanel(url, userContextId, temporary);
        this.hidePopup();
      },
    );

    elements().webPanelPopupNew.listenCancelButtonClick(() => {
      this.hidePopup();
    });
  }

  /**
   *
   * @param {string} url
   * @param {number} userContextId
   * @param {boolean} temporary
   */
  createWebPanel(
    url: string,
    userContextId: number | string,
    temporary: boolean,
  ) {
    const uuid = crypto.randomUUID();
    sendEvents(WebPanelEvents.CREATE_WEB_PANEL, {
      uuid,
      url,
      userContextId,
      temporary,
      newWebPanelPosition: this.newWebPanelPosition,
    });
  }

  openPopup() {
    let suggest = "https://";
    const currentURI = new WindowWrapper().gBrowser.currentURI;

    if (["http", "https"].includes(currentURI.scheme)) {
      suggest = currentURI.spec;
    }

    elements().webPanelPopupNew.openPopup(
      elements().webPanelNewButton.button!,
      suggest,
    );
  }

  hidePopup() {
    elements().webPanelPopupNew.hidePopup();
  }

  getNewWebPanelPosition() {
    return this.newWebPanelPosition;
  }

  setNewWebPanelPosition(value: string) {
    this.newWebPanelPosition = value;
  }
}

export class WebPanelDeleteController {
  constructor() {
    this.#setupListeners();
  }

  #setupListeners() {
    elements().webPanelPopupDelete.listenCancelButtonClick(() =>
      this.hidePopup(),
    );

    elements().webPanelPopupDelete.listenDeleteButtonClick((uuid) => {
      sendEvents(WebPanelEvents.DELETE_WEB_PANEL, { uuid });
      controllers().webPanelsController.saveSettings();
      this.hidePopup();
    });
  }

  openPopup(webPanelController: WebPanelController) {
    elements().webPanelPopupDelete.openPopup(webPanelController);
  }

  hidePopup() {
    elements().webPanelPopupDelete.hidePopup();
  }
}

export class WebPanelMoreController {
  constructor() {
    this.#setupListeners();
  }

  #setupListeners() {
    elements().webPanelPopupMore.listenPopupShowing(() => {
      const webPanelController =
        controllers().webPanelsController.getActive()!;
      elements().webPanelPopupMore.setDefaults(
        webPanelController.dumpSettings(),
      );
    });

    elements().webPanelPopupMore.listenOpenInNewTabButtonClick(
      (event, uuid) => {
        const webPanelController =
          controllers().webPanelsController.get(uuid)!;
        openTrustedLinkInWrapper(
          webPanelController.getTabUrl()!,
          event.ctrlKey ? OPEN_URL_IN.BACKGROUND_TAB : OPEN_URL_IN.TAB,
        );
      },
    );

    elements().webPanelPopupMore.listenCopyPageUrlButtonClick((uuid) => {
      const webPanelController =
        controllers().webPanelsController.get(uuid)!;
      ClipboardHelperWrapper.copyString(webPanelController.getTabUrl()!);
    });

    elements().webPanelPopupMore.listenMobileButtonClick(
      (uuid, mobile) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_MOBILE, {
          uuid,
          mobile,
        });
        controllers().webPanelsController.saveSettings();
      },
    );

    elements().webPanelPopupMore.listenTemporaryButtonClick(
      (uuid, temporary) => {
        const webPanelController =
          controllers().webPanelsController.get(uuid)!;
        webPanelController.setTemporary(temporary);
        controllers().webPanelsController.saveSettings();
      },
    );

    elements().webPanelPopupMore.listenAlwaysOnTopButtonClick(
      (uuid, alwaysOnTop) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ALWAYS_ON_TOP, {
          uuid,
          alwaysOnTop,
        });
        controllers().webPanelsController.saveSettings();
      },
    );

    elements().webPanelPopupMore.listenZoomOutButtonClick((uuid) => {
      sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ZOOM_OUT, {
        uuid,
      });
      controllers().webPanelsController.saveSettings();

      const webPanelController =
        controllers().webPanelsController.get(uuid)!;
      return webPanelController.getZoom();
    });

    elements().webPanelPopupMore.listenZoomInButtonClick((uuid) => {
      sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ZOOM_IN, {
        uuid,
      });
      controllers().webPanelsController.saveSettings();

      const webPanelController =
        controllers().webPanelsController.get(uuid)!;
      return webPanelController.getZoom();
    });

    elements().webPanelPopupMore.listenResetZoomButtonClick((uuid) => {
      sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ZOOM, {
        uuid,
        value: 1,
      });
      controllers().webPanelsController.saveSettings();

      const webPanelController =
        controllers().webPanelsController.get(uuid)!;
      return webPanelController.getZoom();
    });
  }
}

export class WebPanelEditController {
  constructor() {
    this.#setupListeners();
  }

  #setupListeners() {
    elements().webPanelPopupEdit.listenChanges({
      url: (uuid, url, timeout = 0) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_URL, {
          uuid,
          url,
          timeout,
        });
      },
      title: (uuid: string, dynamicTitle: boolean, title: string) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_TITLE, {
          uuid,
          dynamicTitle,
          title,
        });
      },
      faviconURL: (
        uuid: string,
        dynamicFavicon: boolean,
        faviconURL: string,
        timeout = 0,
      ) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_FAVICON_URL, {
          uuid,
          dynamicFavicon,
          faviconURL,
          timeout,
        });
      },
      selectorEnabled: (uuid: string, selectorEnabled: boolean, timeout = 0) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_SELECTOR_ENABLED, {
          uuid,
          selectorEnabled,
          timeout,
        });
      },
      selector: (uuid: string, selector: string, timeout = 0) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_SELECTOR, {
          uuid,
          selector,
          timeout,
        });
      },
      alwaysOnTop: (uuid, alwaysOnTop) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ALWAYS_ON_TOP, {
          uuid,
          alwaysOnTop,
        });
      },
      pinned: (uuid, pinned) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_PINNED, {
          uuid,
          pinned,
        });
      },
      anchor: (uuid, anchor) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ANCHOR, {
          uuid,
          anchor,
        });
      },
      offsetXType: (uuid, offsetXType) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_OFFSET_X_TYPE, {
          uuid,
          offsetXType,
        });
      },
      offsetYType: (uuid, offsetYType) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_OFFSET_Y_TYPE, {
          uuid,
          offsetYType,
        });
      },
      widthType: (uuid, widthType) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_WIDTH_TYPE, {
          uuid,
          widthType,
        });
      },
      heightType: (uuid, heightType) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_HEIGHT_TYPE, {
          uuid,
          heightType,
        });
      },
      userContextId: (uuid, userContextId) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_USER_CONTEXT_ID, {
          uuid,
          userContextId,
        });
      },
      temporary: (uuid, temporary) => {
        const webPanelController =
          controllers().webPanelsController.get(uuid)!;
        webPanelController.setTemporary(temporary);
      },
      mobile: (uuid, mobile) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_MOBILE, {
          uuid,
          mobile,
        });
      },
      loadOnStartup: (uuid, loadOnStartup) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_LOAD_ON_STARTUP, {
          uuid,
          loadOnStartup,
        });
      },
      loadLastUrl: (uuid, loadLastUrl) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_LOAD_LAST_URL, {
          uuid,
          loadLastUrl,
        });
      },
      unloadOnClose: (uuid, unloadOnClose) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_UNLOAD_ON_CLOSE, {
          uuid,
          unloadOnClose,
        });
      },
      shortcut: (uuid, shortcut) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_SHORTCUT, {
          uuid,
          shortcut,
        });
      },
      hideToolbar: (uuid, hideToolbar) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_HIDE_TOOLBAR, {
          uuid,
          hideToolbar,
        });
      },
      hideSoundIcon: (uuid, hideSoundIcon) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_HIDE_SOUND_ICON, {
          uuid,
          hideSoundIcon,
        });
      },
      hideNotificationBadge: (uuid, hideNotificationBadge) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_HIDE_NOTIFICATION_BADGE, {
          uuid,
          hideNotificationBadge,
        });
      },
      periodicReload: (uuid, periodicReload) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_PERIODIC_RELOAD, {
          uuid,
          periodicReload: Number(periodicReload),
        });
      },
      zoomOut: (uuid) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ZOOM_OUT, {
          uuid,
        });
        const webPanelController =
          controllers().webPanelsController.get(uuid)!;
        return webPanelController.getZoom();
      },
      zoomIn: (uuid) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ZOOM_IN, {
          uuid,
        });
        const webPanelController =
          controllers().webPanelsController.get(uuid)!;
        return webPanelController.getZoom();
      },
      zoom: (uuid, value) => {
        sendEvents(WebPanelEvents.EDIT_WEB_PANEL_ZOOM, {
          uuid,
          value,
        });
        const webPanelController =
          controllers().webPanelsController.get(uuid)!;
        return webPanelController.getZoom();
      },
    });

    elements().webPanelPopupEdit.listenCancelButtonClick(() =>
      this.hidePopup(),
    );

    elements().webPanelPopupEdit.listenSaveButtonClick(() => {
      controllers().webPanelsController.saveSettings();
      this.hidePopup();
    });
  }

  openPopup(webPanelController: WebPanelController) {
    elements().webPanelPopupEdit.openPopup(webPanelController);
  }

  hidePopup() {
    elements().webPanelPopupEdit.hidePopup();
  }
}

export class WebPanelTooltipController {
  /**
   *
   * @param {WebPanelController} webPanelController
   */
  openPopup(webPanelController: WebPanelController) {
    const tooltip = elements().webPanelTooltip;
    const title = webPanelController.getTitle();
    const url = webPanelController.getUrlForTooltip();

    // title may be undefined; passed through as in the theme.
    elements()
      .webPanelTooltip.setTitle(title as string)
      .setUrl(url)
      .hideContent();

    const tooltipSetting =
      controllers().sidebarController.getWebPanelTooltip();
    if (tooltipSetting === "title" && title) {
      tooltip.showTitle().show();
    } else if (tooltipSetting === "url") {
      tooltip.showUrl().show();
    } else if (tooltipSetting === "titleandurl") {
      tooltip.showTitle().showUrl().show();
    } else {
      tooltip.hide();
    }
    elements().webPanelTooltip.openPopup(webPanelController.button.button!);
  }

  hidePopup() {
    elements().webPanelTooltip.hidePopup();
  }
}
