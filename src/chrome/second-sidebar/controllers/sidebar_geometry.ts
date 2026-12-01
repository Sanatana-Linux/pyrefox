import { SidebarEvents, listenEvent } from "./events";
import { FloatingWebPanelGeometrySettings } from "../settings/web_panel_settings";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import type { WebPanelController } from "./web_panel";
import type {
  Controllers,
  Elements,
  FloatingGeometry,
  FloatingGeometryCtor,
} from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;
const Geometry =
  FloatingWebPanelGeometrySettings as unknown as FloatingGeometryCtor;

export class SidebarGeometry {
  defaultFloatingOffset: string;
  enableSidebarBoxHint: boolean;

  constructor() {
    this.#setupListeners();

    this.defaultFloatingOffset = "small";
    this.enableSidebarBoxHint = false;
  }

  #setupListeners() {
    listenEvent(SidebarEvents.EDIT_SIDEBAR_DEFAULT_FLOATING_OFFSET, (event) => {
      const value = event.detail.value;
      this.setDefaultFloatingOffset(value);
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_PINNED_GEOMETRY, (event) => {
      const { uuid, width } = event.detail;

      const webPanelController = controllers().webPanelsController.get(uuid)!;
      webPanelController.setPinnedGeometry(width);
      if (webPanelController.isActive()) {
        this.setPinnedGeometry(width);
      }
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_FLOATING_GEOMETRY, (event) => {
      const { uuid, geometry } = event.detail;

      const webPanelController = controllers().webPanelsController.get(uuid)!;
      webPanelController.setFloatingGeometry(geometry);
      if (webPanelController.isActive()) {
        this.setFloatingGeometry(geometry);
      }
    });

    listenEvent(SidebarEvents.RESET_SIDEBAR_FLOATING_POSITION, (event) => {
      const { uuid, isActiveWindow } = event.detail;
      this.resetFloatingGeometry(uuid, { resetPosition: true });
      if (isActiveWindow) {
        controllers().webPanelsController.saveSettings();
      }
    });

    listenEvent(SidebarEvents.RESET_SIDEBAR_FLOATING_WIDTH, (event) => {
      const { uuid, isActiveWindow } = event.detail;
      this.resetFloatingGeometry(uuid, { resetWidth: true });
      if (isActiveWindow) {
        controllers().webPanelsController.saveSettings();
      }
    });

    listenEvent(SidebarEvents.RESET_SIDEBAR_FLOATING_HEIGHT, (event) => {
      const { uuid, isActiveWindow } = event.detail;
      this.resetFloatingGeometry(uuid, { resetHeight: true });
      if (isActiveWindow) {
        controllers().webPanelsController.saveSettings();
      }
    });

    listenEvent(SidebarEvents.RESET_SIDEBAR_FLOATING_ALL, (event) => {
      const { uuid, isActiveWindow } = event.detail;
      this.resetFloatingGeometry(uuid, {
        resetPosition: true,
        resetWidth: true,
        resetHeight: true,
      });
      if (isActiveWindow) {
        controllers().webPanelsController.saveSettings();
      }
    });

    listenEvent(SidebarEvents.EDIT_SIDEBAR_ENABLE_BOX_HINT, (event) => {
      const value = event.detail.value;
      this.setEnableSidebarBoxHint(value);
    });
  }

  calculateAndSetFloatingGeometry(
    webPanelController: WebPanelController,
    {
      top: topArg = null,
      left: leftArg = null,
      width: widthArg = null,
      height: heightArg = null,
      forceUpdate = false,
    }: {
      top?: number | null;
      left?: number | null;
      width?: number | null;
      height?: number | null;
      forceUpdate?: boolean;
    } = {},
  ): void {
    if (controllers().sidebarController.closed()) return;
    const areaRect = elements().sidebarBoxArea.getBoundingClientRect();
    const boxRect = elements().sidebarBox.getBoundingClientRect();

    const areaTop = 0;
    const areaLeft = 0;
    const areaRight = areaRect.right - areaRect.left;
    const areaBottom = areaRect.bottom - areaRect.top;

    const sameWidth = widthArg === null;
    const sameHeight = heightArg === null;

    let top = topArg ?? boxRect.top;
    let left = leftArg ?? boxRect.left;
    let width = widthArg ?? boxRect.width;
    let height = heightArg ?? boxRect.height;

    top -= areaRect.top;
    left -= areaRect.left;

    // check left border
    if (left < areaLeft) {
      left = areaLeft;
      if (!sameWidth || forceUpdate) {
        width = boxRect.right - areaRect.left;
      }
    }
    // check right border
    if (left + width > areaRight) {
      if (sameWidth || forceUpdate) {
        left = areaRight - width;
      } else {
        width = areaRight - left;
      }
    }
    // check top border
    if (top < 0) {
      height = boxRect.height;
      top = areaTop;
    }
    // check bottom border
    if (top + height > areaBottom) {
      if (sameHeight || forceUpdate) {
        top = areaBottom - height;
      } else {
        height = areaBottom - top;
      }
    }

    const convert = (value: number, type: string, dimension: number): string => {
      if (type === "absolute") {
        return value + "px";
      } else {
        return `${(value / dimension) * 100}%`;
      }
    };

    const offsetXType = webPanelController.getOffsetXType();
    const offsetYType = webPanelController.getOffsetYType();
    const widthType = webPanelController.getWidthType();
    const heightType = webPanelController.getHeightType();
    let anchor = webPanelController.getAnchor();

    // Numbers until an anchor branch converts them to CSS strings.
    let topCSS: string | number = top;
    let leftCSS: string | number = left;
    let right: string | undefined, bottom: string | undefined;
    let margin = "unset";

    // calculate bounds
    if (anchor == "default") anchor = this.getDefaultAnchor();
    if (anchor == "topleft") {
      topCSS = convert(top, offsetYType, areaRect.height);
      leftCSS = convert(left, offsetXType, areaRect.width);
      right = bottom = "unset";
    } else if (anchor === "topright") {
      topCSS = convert(top, offsetYType, areaRect.height);
      right = convert(areaRight - left - width, offsetXType, areaRect.width);
      leftCSS = bottom = "unset";
    } else if (anchor == "bottomleft") {
      bottom = convert(areaBottom - top - height, offsetYType, areaRect.height);
      leftCSS = convert(left, offsetXType, areaRect.width);
      topCSS = right = "unset";
    } else if (anchor == "bottomright") {
      bottom = convert(areaBottom - top - height, offsetYType, areaRect.height);
      right = convert(areaRight - left - width, offsetXType, areaRect.width);
      topCSS = leftCSS = "unset";
    } else if (anchor == "center") {
      topCSS = leftCSS = right = bottom = "0";
      margin = "auto";
    }

    // calculate width
    const widthCSS =
      sameWidth && !forceUpdate
        ? elements().sidebarBox.getProperty("width")
        : convert(width, widthType, areaRect.width);

    // calculate height
    const heightCSS =
      sameHeight && !forceUpdate
        ? elements().sidebarBox.getProperty("height")
        : convert(height, heightType, areaRect.height);

    const geometry = new Geometry(
      elements().sidebarWrapper.getPosition(),
      this.getDefaultFloatingOffsetCSS(),
      {
        anchor,
        offsetXType,
        offsetYType,
        widthType,
        heightType,
        top: topCSS,
        left: leftCSS,
        right,
        bottom,
        width: widthCSS,
        height: heightCSS,
        margin,
      },
    );

    webPanelController.setFloatingGeometry(geometry);
    this.setFloatingGeometry(geometry);
  }

  loadAndSetFloatingGeometry(): void {
    const webPanelController = controllers().webPanelsController.getActive()!;
    const geometry = webPanelController.getFloatingGeometry();
    this.setFloatingGeometry(geometry);
  }

  setFloatingGeometry(floatingGeometry: FloatingGeometry): void {
    let { anchor, margin } = floatingGeometry;
    const { width, height } = floatingGeometry;
    // "center" sets numeric 0, as in the theme.
    let top: string | number = floatingGeometry.top;
    let left: string | number = floatingGeometry.left;
    let right: string | number = floatingGeometry.right;
    let bottom: string | number = floatingGeometry.bottom;
    if (anchor == "default") anchor = this.getDefaultAnchor();
    if (anchor == "topleft") right = bottom = "unset";
    else if (anchor == "topright") left = bottom = "unset";
    else if (anchor == "bottomleft") top = right = "unset";
    else if (anchor == "bottomright") top = left = "unset";
    else if (anchor == "center") {
      top = left = right = bottom = 0;
      margin = "auto";
    }
    // style.setProperty stringifies numbers; casts only satisfy the signature.
    elements()
      .sidebarBox.setProperty("top", top as string)
      .setProperty("left", left as string)
      .setProperty("right", right as string)
      .setProperty("bottom", bottom as string)
      .setProperty("width", width)
      .setProperty("height", height)
      .setProperty("margin", margin);
  }

  resetFloatingGeometry(
    uuid: string,
    {
      resetPosition = false,
      resetWidth = false,
      resetHeight = false,
    }: { resetPosition?: boolean; resetWidth?: boolean; resetHeight?: boolean } = {},
  ): void {
    const webPanelController = controllers().webPanelsController.get(uuid)!;
    const position = elements().sidebarWrapper.getPosition();
    const geometry = webPanelController.getFloatingGeometry();
    const defaultOffset = this.getDefaultFloatingOffsetCSS();
    const defaultGeometry = new Geometry(position, defaultOffset);

    if (resetPosition) {
      geometry.anchor = defaultGeometry.anchor;
      geometry.offsetXType = defaultGeometry.offsetXType;
      geometry.offsetYType = defaultGeometry.offsetYType;
      geometry.top = defaultGeometry.top;
      geometry.left = defaultGeometry.left;
      geometry.right = defaultGeometry.right;
      geometry.bottom = defaultGeometry.bottom;
      geometry.margin = defaultGeometry.margin;
    }
    if (resetWidth) {
      geometry.widthType = defaultGeometry.widthType;
      geometry.width = defaultGeometry.width;
    }
    if (resetHeight) {
      const offset = geometry.top !== "unset" ? geometry.top : geometry.bottom;
      geometry.heightType = defaultGeometry.heightType;
      geometry.height = defaultGeometry.makeDefaultHeight(offset);
    }

    webPanelController.setFloatingGeometry(geometry);
    this.setFloatingGeometry(geometry);
    if (webPanelController.isActive()) {
      controllers().webPanelsController.saveSettings();
    }
  }

  loadAndSetPinnedGeometry(): void {
    const webPanelController = controllers().webPanelsController.getActive()!;
    const geometry = webPanelController.getPinnedGeometry();
    this.setPinnedGeometry(geometry.width);
  }

  setPinnedGeometry(width: string | null): void {
    // Vaporfox: the theme passed the method itself instead of its result.
    const defaultGeometry = new Geometry(
      elements().sidebarWrapper.getPosition(),
      this.getDefaultFloatingOffsetCSS(),
    );
    width ??= defaultGeometry.width;
    elements().sidebarBox.setProperty("width", width);
  }

  getDefaultAnchor(): string {
    const position = elements().sidebarWrapper.getPosition();
    return position == "left" ? "topleft" : "topright";
  }

  getDefaultFloatingOffset(): string {
    return this.defaultFloatingOffset;
  }

  getDefaultFloatingOffsetCSS(): string {
    return `var(--space-${this.getDefaultFloatingOffset()})`;
  }

  setDefaultFloatingOffset(value: string): void {
    this.defaultFloatingOffset = value;
  }

  getEnableSidebarBoxHint(): boolean {
    return this.enableSidebarBoxHint;
  }

  setEnableSidebarBoxHint(value: boolean): void {
    this.enableSidebarBoxHint = value;
  }
}
