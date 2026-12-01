import { FALLBACK_ICON, fetchIconURL } from "../utils/icons";
import { NotificationBadge } from "./notification_badge";
import { WebPanelSettings } from "../settings/web_panel_settings";
import { WebPanelSoundIcon } from "./web_panel_sound_icon";
import { Widget } from "./base/widget";
import { applyContainerColor } from "../utils/containers";
import { clearUrl } from "../utils/url";
import { ellipsis } from "../utils/string";
const URL_LABEL_LIMIT = 24;
const URL_TOOLTIP_LIMIT = 64;

// The WebPanelSettings fields the button reads.
interface ButtonSettings {
  uuid: string;
  userContextId: number | string;
  url: string;
  hideSoundIcon: boolean;
  hideNotificationBadge: boolean;
  dynamicFavicon: boolean;
  faviconURL?: string | null;
}

export class WebPanelButton extends Widget {
  declare soundIcon: WebPanelSoundIcon;
  declare notificationBadge: NotificationBadge;

  /**
   *
   * @param {WebPanelSettings} webPanelSettings
   * @param {string?} position
   */
  constructor(
    webPanelSettings: WebPanelSettings & ButtonSettings,
    position: "before" | "after" | null = null,
  ) {
    super({
      id: webPanelSettings.uuid,
      classList: ["sb2-main-button", "sb2-main-web-panel-button"],
      context: "sb2-web-panel-button-menupopup",
      position,
    });

    this.soundIcon = new WebPanelSoundIcon();
    this.notificationBadge = new NotificationBadge();
    this.doWhenBadgeStackReady((badgeStackXUL) => {
      badgeStackXUL.appendChild(this.soundIcon.element);
      badgeStackXUL.appendChild(this.notificationBadge.element);
    });

    this.setUserContextId(webPanelSettings.userContextId).setLabel(
      webPanelSettings.url,
    );

    this.hideSoundIcon(webPanelSettings.hideSoundIcon);
    this.hideNotificationBadge(webPanelSettings.hideNotificationBadge);

    if (webPanelSettings.dynamicFavicon) {
      fetchIconURL(webPanelSettings.url).then((faviconURL) => {
        // utils/icons is untyped; fetchIconURL resolves to a URL string.
        this.setIcon(faviconURL as string);
      });
    } else {
      this.setIcon(webPanelSettings.faviconURL ?? FALLBACK_ICON);
    }
  }

  /**
   *
   * @param {boolean} value
   * @returns {WebPanelButton}
   */
  hideSoundIcon(value: boolean) {
    return this.doWhenButtonReady(() => {
      if (value) {
        this.soundIcon.hide();
      } else {
        this.soundIcon.show();
      }
    });
  }

  /**
   *
   * @param {boolean} isSoundPlaying
   * @param {boolean} isMuted
   * @returns {WebPanelButton}
   */
  setSoundIcon(isSoundPlaying: boolean, isMuted: boolean) {
    return this.doWhenButtonReady(() => {
      this.soundIcon.setSoundPlaying(isSoundPlaying).setMuted(isMuted);
    });
  }

  /**
   *
   * @param {boolean} value
   * @returns {WebPanelButton}
   */
  hideNotificationBadge(value: boolean) {
    return this.doWhenButtonReady(() => {
      if (value) {
        this.notificationBadge.hide();
      } else {
        this.notificationBadge.show();
      }
    });
  }

  /**
   *
   * @param {number?} value
   * @returns {WebPanelButton}
   */
  setNotificationBadge(value: number | null) {
    return this.doWhenButtonReady(() => {
      this.notificationBadge.setValue(value);
    });
  }

  setLabel(text: string): this {
    text = ellipsis(clearUrl(text), URL_LABEL_LIMIT);
    return Widget.prototype.setLabel.call(this, text) as this;
  }

  setTooltipText(text: string): this {
    text = ellipsis(clearUrl(text), URL_TOOLTIP_LIMIT);
    return Widget.prototype.setTooltipText.call(this, text) as this;
  }

  /**
   *
   * @param {string} userContextId
   * @returns {WebPanelButton}
   */
  setUserContextId(userContextId: number | string) {
    return this.doWhenBadgeStackReady((badgeStackXUL) =>
      applyContainerColor(userContextId, badgeStackXUL as HTMLElement),
    );
  }

  getLoading() {
    // The theme assumes the button exists here; `!` keeps that (throws if not).
    return this.button!.hasAttribute("loading");
  }

  /**
   *
   * @param {boolean} loading
   * @returns {WebPanelButton}
   */
  setLoading(loading: boolean) {
    // doWhenButtonReady only runs the callback once this.button is non-null.
    return this.doWhenButtonReady(() => {
      if (loading) {
        this.button!.setAttribute("loading", true);
      } else {
        this.button!.removeAttribute("loading");
      }
    });
  }
}
