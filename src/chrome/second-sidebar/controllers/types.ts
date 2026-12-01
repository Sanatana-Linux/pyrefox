// Type-only views of the SidebarControllers registry. Its static fields are
// assigned in create() and not declared, so controllers cast to this shape.
import type { ContextMenuItemsController } from "./context_menu_items";
import type { Shortcuts } from "./shortcuts";
import type { SidebarController } from "./sidebar";
import type { SidebarGeometry } from "./sidebar_geometry";
import type { SidebarMainCollapser } from "./sidebar_main_collapser";
import type { SidebarMainController } from "./sidebar_main";
import type { SidebarMainSettingsController } from "./sidebar_main_settings";
import type { SidebarMover } from "./sidebar_mover";
import type { SidebarResizer } from "./sidebar_resizer";
import type { SidebarSplitterController } from "./sidebar_splitter";
import type { SidebarToolbarCollapser } from "./sidebar_toolbar_collapser";
import type {
  WebPanelDeleteController,
  WebPanelEditController,
  WebPanelMoreController,
  WebPanelNewController,
  WebPanelTooltipController,
} from "./web_panel_dialogs";
import type { WebPanelsController } from "./web_panels";
import type { AfterSplitter } from "../xul/after_splitter";
import type { GeometryHint } from "../xul/geometry_hint";
import type { OpenLinkAsTempWebPanelMenuItem } from "../xul/open_link_as_temp_web_panel";
import type { OpenLinkAsWebPanelMenuItem } from "../xul/open_link_as_web_panel";
import type { SearchInWebPanelMenuItem } from "../xul/search_in_web_panel";
import type { SidebarBox } from "../xul/sidebar_box";
import type { SidebarBoxArea } from "../xul/sidebar_box_area";
import type { SidebarCollapseButton } from "../xul/sidebar_collapse_button";
import type { SidebarMain } from "../xul/sidebar_main";
import type { SidebarMainMenuPopup } from "../xul/sidebar_main_menupopup";
import type { SidebarMainPopupSettings } from "../xul/sidebar_main_popup_settings";
import type { SidebarResizer as XULSidebarResizer } from "../xul/sidebar_resizer";
import type { SidebarSplitter } from "../xul/sidebar_splitter";
import type { SidebarToolbar } from "../xul/sidebar_toolbar";
import type { SidebarWrapper } from "../xul/sidebar_wrapper";
import type { WebPanelMenuPopup } from "../xul/web_panel_menupopup";
import type { WebPanelNewButton } from "../xul/web_panel_new_button";
import type { WebPanelPopupDelete } from "../xul/web_panel_popup_delete";
import type { WebPanelPopupEdit } from "../xul/web_panel_popup_edit";
import type { WebPanelPopupMore } from "../xul/web_panel_popup_more";
import type { WebPanelPopupNew } from "../xul/web_panel_popup_new";
import type { WebPanelTooltip } from "../xul/web_panel_tooltip";
import type { WebPanelsBrowser } from "../xul/web_panels_browser";
import type { FloatingWebPanelGeometryObject } from "../settings/web_panel_settings";

// Type-only view of the SidebarElements registry (fields assigned in create()).
export interface Elements {
  sidebarWrapper: SidebarWrapper;
  sidebarMain: SidebarMain;
  sidebarBoxArea: SidebarBoxArea;
  sidebarBox: SidebarBox;
  sidebarToolbar: SidebarToolbar;
  webPanelsBrowser: WebPanelsBrowser;
  sidebarResizerTop: XULSidebarResizer;
  sidebarResizerLeft: XULSidebarResizer;
  sidebarResizerRight: XULSidebarResizer;
  sidebarResizerBottom: XULSidebarResizer;
  sidebarResizerTopLeft: XULSidebarResizer;
  sidebarResizerTopRight: XULSidebarResizer;
  sidebarResizerBottomLeft: XULSidebarResizer;
  sidebarResizerBottomRight: XULSidebarResizer;
  sidebarSplitter: SidebarSplitter;
  afterSplitter: AfterSplitter;
  geometryHint: GeometryHint;
  webPanelNewButton: WebPanelNewButton;
  sidebarCollapseButton: SidebarCollapseButton;
  webPanelTooltip: WebPanelTooltip;
  webPanelMenuPopup: WebPanelMenuPopup;
  webPanelPopupNew: WebPanelPopupNew;
  webPanelPopupEdit: WebPanelPopupEdit;
  webPanelPopupMore: WebPanelPopupMore;
  webPanelPopupDelete: WebPanelPopupDelete;
  sidebarMainPopupSettings: SidebarMainPopupSettings;
  sidebarMainMenuPopup: SidebarMainMenuPopup;
  openLinkAsWebPanelMenuItem: OpenLinkAsWebPanelMenuItem;
  openLinkAsTempWebPanelMenuItem: OpenLinkAsTempWebPanelMenuItem;
  searchInWebPanelMenuItem: SearchInWebPanelMenuItem;
}

export interface Controllers {
  sidebarMainController: SidebarMainController;
  sidebarMainCollapser: SidebarMainCollapser;
  sidebarMainSettingsController: SidebarMainSettingsController;
  sidebarController: SidebarController;
  sidebarGeometry: SidebarGeometry;
  sidebarToolbarCollapser: SidebarToolbarCollapser;
  sidebarMover: SidebarMover;
  sidebarResizer: SidebarResizer;
  sidebarSplitterController: SidebarSplitterController;
  webPanelTooltipController: WebPanelTooltipController;
  webPanelsController: WebPanelsController;
  webPanelsShortcuts: Shortcuts;
  webPanelNewController: WebPanelNewController;
  webPanelEditController: WebPanelEditController;
  webPanelMoreController: WebPanelMoreController;
  webPanelDeleteController: WebPanelDeleteController;
  contextMenuItemsController: ContextMenuItemsController;
}

// Shape of FloatingWebPanelGeometrySettings (its fields are not declared yet).
export interface FloatingGeometry {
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
  makeDefaultHeight(offsetCSS: string): string;
  toObject(): FloatingWebPanelGeometryObject;
}

export type FloatingGeometryCtor = new (
  sidebarPosition: string | null,
  defaultFloatingOffsetCSS: unknown,
  params?: Partial<Record<keyof FloatingGeometry, unknown>>,
) => FloatingGeometry;
