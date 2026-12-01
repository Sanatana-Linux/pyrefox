// Consolidated module — merged from the former settings/*.mjs files.
import { ScriptSecurityManagerWrapper } from "../wrappers/services";

export interface FloatingWebPanelGeometryObject {
  anchor: string;
  offsetXType: string;
  offsetYType: string;
  widthType: string;
  heightType: string;
  top: string;
  left: string;
  right: string;
  bottom: string;
  width: string;
  height: string;
  margin: string;
}

export interface PinnedWebPanelGeometryObject {
  width: string;
}

export class FloatingWebPanelGeometrySettings {
  declare anchor: string;
  declare offsetXType: string;
  declare offsetYType: string;
  declare widthType: string;
  declare heightType: string;
  declare top: string;
  declare left: string;
  declare right: string;
  declare bottom: string;
  declare width: string;
  declare height: string;
  declare margin: string;

  constructor(
    sidebarPosition: string,
    defaultFloatingOffsetCSS: string,
    {
      anchor = "default",
      offsetXType = "absolute",
      offsetYType = "absolute",
      widthType = "absolute",
      heightType = "relative",
      top = defaultFloatingOffsetCSS,
      left = sidebarPosition === "left" ? defaultFloatingOffsetCSS : "unset",
      right = sidebarPosition === "right" ? defaultFloatingOffsetCSS : "unset",
      bottom = "unset",
      width = "600px",
      height,
      margin = "unset",
    }: Partial<FloatingWebPanelGeometryObject> = {},
  ) {
    this.anchor = anchor;
    this.offsetXType = offsetXType;
    this.offsetYType = offsetYType;
    this.widthType = widthType;
    this.heightType = heightType;
    this.top = top;
    this.left = left;
    this.right = right;
    this.bottom = bottom;
    this.width = width;
    // The theme used `this` in the parameter default, which TS rejects (TS2333).
    this.height =
      height === undefined ? this.makeDefaultHeight(defaultFloatingOffsetCSS) : height;
    this.margin = margin;
  }

  static fromObject(
    sidebarPosition: string,
    defaultFloatingOffsetCSS: string,
    object?: Partial<FloatingWebPanelGeometryObject>,
  ): FloatingWebPanelGeometrySettings {
    return new FloatingWebPanelGeometrySettings(
      sidebarPosition,
      defaultFloatingOffsetCSS,
      object,
    );
  }

  toObject(): FloatingWebPanelGeometryObject {
    return {
      anchor: this.anchor,
      offsetXType: this.offsetXType,
      offsetYType: this.offsetYType,
      widthType: this.widthType,
      heightType: this.heightType,
      top: this.top,
      left: this.left,
      right: this.right,
      bottom: this.bottom,
      width: this.width,
      height: this.height,
      margin: this.margin,
    };
  }

  makeDefaultHeight(offsetCSS: string): string {
    return `calc(100% - ${offsetCSS} * 2)`;
  }
}

export class PinnedWebPanelGeometrySettings {
  declare width: string;

  constructor({ width = "600px" }: Partial<PinnedWebPanelGeometryObject> = {}) {
    this.width = width;
  }

  static fromObject(object?: Partial<PinnedWebPanelGeometryObject>): PinnedWebPanelGeometrySettings {
    return new PinnedWebPanelGeometrySettings(object);
  }

  toObject(): PinnedWebPanelGeometryObject {
    return { width: this.width };
  }
}

export interface WebPanelSettingsObject {
  uuid: string;
  url: string;
  dynamicTitle: boolean;
  title: string;
  dynamicFavicon: boolean;
  faviconURL: string;
  pinned: boolean;
  alwaysOnTop: boolean;
  mobile: boolean;
  zoom: number;
  loadOnStartup: boolean;
  loadLastUrl: boolean;
  unloadOnClose: boolean;
  hideToolbar: boolean;
  /** Default is the numeric DEFAULT_USER_CONTEXT_ID; menulist values come back as strings. */
  userContextId: number | string;
  periodicReload: number;
  hideSoundIcon: boolean;
  hideNotificationBadge: boolean;
  selectorEnabled: boolean;
  selector: string;
  floatingGeometry: FloatingWebPanelGeometryObject;
  pinnedGeometry: PinnedWebPanelGeometryObject;
  temporary: boolean;
  shortcut: string;
}

type WebPanelSettingsParams = Partial<
  Omit<WebPanelSettingsObject, "uuid" | "url" | "floatingGeometry" | "pinnedGeometry"> & {
    floatingGeometry: FloatingWebPanelGeometrySettings;
    pinnedGeometry: PinnedWebPanelGeometrySettings;
  }
>;

export class WebPanelSettings {
  declare uuid: string;
  declare url: string;
  declare dynamicTitle: boolean;
  declare title: string;
  declare dynamicFavicon: boolean;
  declare faviconURL: string;
  declare pinned: boolean;
  declare alwaysOnTop: boolean;
  declare mobile: boolean;
  declare zoom: number;
  declare loadOnStartup: boolean;
  declare loadLastUrl: boolean;
  declare unloadOnClose: boolean;
  declare hideToolbar: boolean;
  declare userContextId: number | string;
  declare periodicReload: number;
  declare hideSoundIcon: boolean;
  declare hideNotificationBadge: boolean;
  declare selectorEnabled: boolean;
  declare selector: string;
  declare floatingGeometry: FloatingWebPanelGeometrySettings;
  declare pinnedGeometry: PinnedWebPanelGeometrySettings;
  declare temporary: boolean;
  declare shortcut: string;

  constructor(
    sidebarPosition: string,
    defaultFloatingOffsetCSS: string,
    uuid: string,
    url: string,
    {
      dynamicTitle = true,
      title = "",
      dynamicFavicon = true,
      faviconURL = "",
      pinned = false,
      alwaysOnTop = false,
      mobile = false,
      zoom = 1,
      loadOnStartup = true,
      loadLastUrl = false,
      unloadOnClose = false,
      hideToolbar = false,
      userContextId = ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID,
      periodicReload = 0,
      hideSoundIcon = false,
      hideNotificationBadge = false,
      selectorEnabled = false,
      selector = "",
      floatingGeometry = new FloatingWebPanelGeometrySettings(
        sidebarPosition,
        defaultFloatingOffsetCSS,
      ),
      pinnedGeometry = new PinnedWebPanelGeometrySettings(),
      temporary = false,
      shortcut = "",
    }: WebPanelSettingsParams = {},
  ) {
    this.uuid = uuid;
    this.url = url;
    this.dynamicTitle = dynamicTitle;
    this.title = title;
    this.dynamicFavicon = dynamicFavicon;
    this.faviconURL = faviconURL;
    this.pinned = pinned;
    this.alwaysOnTop = alwaysOnTop;
    this.mobile = mobile;
    this.zoom = zoom;
    this.loadOnStartup = loadOnStartup;
    this.loadLastUrl = loadLastUrl;
    this.unloadOnClose = unloadOnClose;
    this.hideToolbar = hideToolbar;
    this.userContextId = userContextId;
    this.periodicReload = periodicReload;
    this.hideSoundIcon = hideSoundIcon;
    this.hideNotificationBadge = hideNotificationBadge;
    this.selectorEnabled = selectorEnabled;
    this.selector = selector;
    this.floatingGeometry = floatingGeometry;
    this.pinnedGeometry = pinnedGeometry;
    this.temporary = temporary;
    this.shortcut = shortcut;
  }

  static fromObject(
    sidebarPosition: string,
    defaultFloatingOffsetCSS: string,
    object: Partial<WebPanelSettingsObject> & Pick<WebPanelSettingsObject, "uuid" | "url">,
  ): WebPanelSettings {
    return new WebPanelSettings(
      sidebarPosition,
      defaultFloatingOffsetCSS,
      object.uuid,
      object.url,
      {
        dynamicTitle: object.dynamicTitle,
        title: object.title,
        dynamicFavicon: object.dynamicFavicon,
        faviconURL: object.faviconURL,
        pinned: object.pinned,
        alwaysOnTop: object.alwaysOnTop,
        mobile: object.mobile,
        zoom: object.zoom,
        loadOnStartup: object.loadOnStartup,
        loadLastUrl: object.loadLastUrl,
        unloadOnClose: object.unloadOnClose,
        hideToolbar: object.hideToolbar,
        userContextId: object.userContextId,
        periodicReload: object.periodicReload,
        hideSoundIcon: object.hideSoundIcon,
        hideNotificationBadge: object.hideNotificationBadge,
        selectorEnabled: object.selectorEnabled,
        selector: object.selector,
        floatingGeometry: FloatingWebPanelGeometrySettings.fromObject(
          sidebarPosition,
          defaultFloatingOffsetCSS,
          object.floatingGeometry,
        ),
        pinnedGeometry: PinnedWebPanelGeometrySettings.fromObject(
          object.pinnedGeometry,
        ),
        temporary: object.temporary,
        shortcut: object.shortcut,
      },
    );
  }

  toObject(): WebPanelSettingsObject {
    return {
      uuid: this.uuid,
      url: this.url,
      dynamicTitle: this.dynamicTitle,
      title: this.title,
      dynamicFavicon: this.dynamicFavicon,
      faviconURL: this.faviconURL,
      pinned: this.pinned,
      alwaysOnTop: this.alwaysOnTop,
      mobile: this.mobile,
      zoom: this.zoom,
      loadOnStartup: this.loadOnStartup,
      loadLastUrl: this.loadLastUrl,
      unloadOnClose: this.unloadOnClose,
      hideToolbar: this.hideToolbar,
      userContextId: this.userContextId,
      periodicReload: this.periodicReload,
      hideSoundIcon: this.hideSoundIcon,
      hideNotificationBadge: this.hideNotificationBadge,
      selectorEnabled: this.selectorEnabled,
      selector: this.selector,
      floatingGeometry: this.floatingGeometry.toObject(),
      pinnedGeometry: this.pinnedGeometry.toObject(),
      temporary: this.temporary,
      shortcut: this.shortcut,
    };
  }
}
