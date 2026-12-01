// Vaporfox: the theme fetched PopupNotifications.sys.mjs, regex-rewrote it,
// wrote the copy into the profile and imported it. patches/0004 adds an
// alwaysActive option to the stock module instead. Only the web-panels window
// (window[1]) passes it, so every other window keeps the Bug 1892756 check.
const MODULE_URL = "resource://gre/modules/PopupNotifications.sys.mjs";

interface PopupNotificationsOptions {
  shouldSuppress: () => boolean;
  getVisibleAnchorElement: () => Element | null;
  alwaysActive: boolean;
}
interface PopupNotificationsInstance {
  _alwaysActive?: unknown;
}
type PopupNotificationsCtor = new (
  tabbrowser: TabBrowser,
  panel: Element | null,
  iconBox: Element | null,
  options: PopupNotificationsOptions,
) => PopupNotificationsInstance;
interface PanelWindow extends Window {
  gBrowser: TabBrowser;
}
interface LazyChromeUtils {
  defineLazyGetter(target: object, name: string, getter: () => unknown): void;
}

export class PopupNotificationsPatcher {
  static patch(): void {
    const { PopupNotifications } = ChromeUtils.importESModule(MODULE_URL) as {
      PopupNotifications?: unknown;
    };
    if (typeof PopupNotifications !== "function") {
      throw new Error(`[vaporfox] ${MODULE_URL} no longer exports PopupNotifications`);
    }
    const childWindow = window[1] as PanelWindow | undefined;
    if (!childWindow) {
      throw new Error("[vaporfox] web-panels window (window[1]) is missing");
    }
    (ChromeUtils as unknown as LazyChromeUtils).defineLazyGetter(childWindow, "PopupNotifications", () => {
      const doc = childWindow.document;
      const popupNotifications = new (PopupNotifications as PopupNotificationsCtor)(
        childWindow.gBrowser,
        doc.getElementById("notification-popup"),
        doc.getElementById("notification-popup-box"),
        {
          shouldSuppress: () => false,
          getVisibleAnchorElement: () => doc.getElementById("mainPopupSet"),
          alwaysActive: true,
        },
      );
      if (popupNotifications._alwaysActive !== true) {
        throw new Error(
          "[vaporfox] PopupNotifications ignored alwaysActive; patches/0004 is not applied",
        );
      }
      return popupNotifications;
    });
  }
}
