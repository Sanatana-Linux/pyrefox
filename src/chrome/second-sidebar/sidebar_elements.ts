import { debugLog } from "./utils/log";
import { AfterSplitter } from "./xul/after_splitter";
import { CustomizableUIWrapper } from "./wrappers/customizable_ui";
import { GeometryHint } from "./xul/geometry_hint";
import { OpenLinkAsTempWebPanelMenuItem } from "./xul/open_link_as_temp_web_panel";
import { OpenLinkAsWebPanelMenuItem } from "./xul/open_link_as_web_panel";
import { SearchInWebPanelMenuItem } from "./xul/search_in_web_panel";
import { SidebarBox } from "./xul/sidebar_box";
import { SidebarBoxArea } from "./xul/sidebar_box_area";
import { SidebarCollapseButton } from "./xul/sidebar_collapse_button";
import { SidebarMain } from "./xul/sidebar_main";
import { SidebarMainMenuPopup } from "./xul/sidebar_main_menupopup";
import { SidebarMainPopupSettings } from "./xul/sidebar_main_popup_settings";
import { SidebarResizer } from "./xul/sidebar_resizer";
import { SidebarSplitter } from "./xul/sidebar_splitter";
import { SidebarToolbar } from "./xul/sidebar_toolbar";
import { SidebarWrapper } from "./xul/sidebar_wrapper";
import { WebPanelMenuPopup } from "./xul/web_panel_menupopup";
import { WebPanelNewButton } from "./xul/web_panel_new_button";
import { WebPanelPopupDelete } from "./xul/web_panel_popup_delete";
import { WebPanelPopupEdit } from "./xul/web_panel_popup_edit";
import { WebPanelPopupMore } from "./xul/web_panel_popup_more";
import { WebPanelPopupNew } from "./xul/web_panel_popup_new";
import { WebPanelTooltip } from "./xul/web_panel_tooltip";
import { WebPanelsBrowser } from "./xul/web_panels_browser";
import { XULElement } from "./xul/base/xul_element";

export class SidebarElements {
  declare static sidebarWrapper: SidebarWrapper;
  declare static sidebarMain: SidebarMain;
  declare static sidebarBoxArea: SidebarBoxArea;
  declare static sidebarBox: SidebarBox;
  declare static sidebarToolbar: SidebarToolbar;
  declare static webPanelsBrowser: WebPanelsBrowser;
  declare static sidebarResizerTop: SidebarResizer;
  declare static sidebarResizerLeft: SidebarResizer;
  declare static sidebarResizerRight: SidebarResizer;
  declare static sidebarResizerBottom: SidebarResizer;
  declare static sidebarResizerTopLeft: SidebarResizer;
  declare static sidebarResizerTopRight: SidebarResizer;
  declare static sidebarResizerBottomLeft: SidebarResizer;
  declare static sidebarResizerBottomRight: SidebarResizer;
  declare static sidebarSplitter: SidebarSplitter;
  declare static afterSplitter: AfterSplitter;
  declare static geometryHint: GeometryHint;
  declare static webPanelNewButton: WebPanelNewButton;
  declare static sidebarCollapseButton: SidebarCollapseButton;
  declare static webPanelTooltip: WebPanelTooltip;
  declare static webPanelMenuPopup: WebPanelMenuPopup;
  declare static webPanelPopupNew: WebPanelPopupNew;
  declare static webPanelPopupEdit: WebPanelPopupEdit;
  declare static webPanelPopupMore: WebPanelPopupMore;
  declare static webPanelPopupDelete: WebPanelPopupDelete;
  declare static sidebarMainPopupSettings: SidebarMainPopupSettings;
  declare static sidebarMainMenuPopup: SidebarMainMenuPopup;
  declare static openLinkAsWebPanelMenuItem: OpenLinkAsWebPanelMenuItem;
  declare static openLinkAsTempWebPanelMenuItem: OpenLinkAsTempWebPanelMenuItem;
  declare static searchInWebPanelMenuItem: SearchInWebPanelMenuItem;

  static create(): void {
    debugLog("Sidebar creation...");
    this.#createSidebar();

    debugLog("Sidebar registration...");
    this.#registerSidebar();

    debugLog("Widgets creation...");
    this.#createWidgets();

    debugLog("Popups creation...");
    this.#createPopups();

    debugLog("Context menu items creation...");
    this.#createContextMenuItems();
  }

  static #createSidebar() {
    this.sidebarWrapper = new SidebarWrapper();
    this.sidebarMain = new SidebarMain();
    this.sidebarBoxArea = new SidebarBoxArea();
    this.sidebarBox = new SidebarBox();
    this.sidebarToolbar = new SidebarToolbar();
    this.webPanelsBrowser = new WebPanelsBrowser();
    this.sidebarResizerTop = new SidebarResizer("top");
    this.sidebarResizerLeft = new SidebarResizer("left");
    this.sidebarResizerRight = new SidebarResizer("right");
    this.sidebarResizerBottom = new SidebarResizer("bottom");
    this.sidebarResizerTopLeft = new SidebarResizer("topleft");
    this.sidebarResizerTopRight = new SidebarResizer("topright");
    this.sidebarResizerBottomLeft = new SidebarResizer("bottomleft");
    this.sidebarResizerBottomRight = new SidebarResizer("bottomright");
    this.sidebarSplitter = new SidebarSplitter();
    this.afterSplitter = new AfterSplitter();
    this.geometryHint = new GeometryHint();

    const browser = new XULElement({
      element: document.getElementById("browser"),
    });
    browser.appendChildren(
      this.sidebarWrapper.appendChildren(
        this.sidebarMain,
        this.sidebarBoxArea.appendChildren(
          this.sidebarBox.appendChildren(
            this.sidebarToolbar,
            this.webPanelsBrowser,
            this.geometryHint,
            this.sidebarResizerTop,
            this.sidebarResizerLeft,
            this.sidebarResizerRight,
            this.sidebarResizerBottom,
            this.sidebarResizerTopLeft,
            this.sidebarResizerTopRight,
            this.sidebarResizerBottomLeft,
            this.sidebarResizerBottomRight,
          ),
          this.sidebarSplitter,
          this.afterSplitter,
        ),
      ),
    );
  }

  static #registerSidebar() {
    CustomizableUIWrapper.registerArea(this.sidebarMain.id, {
      defaultPlacements: ["new-web-panel"],
    });
    CustomizableUIWrapper.registerToolbarNode(this.sidebarMain.getXUL());
  }

  static #createWidgets() {
    this.webPanelNewButton = new WebPanelNewButton();
    this.sidebarCollapseButton = new SidebarCollapseButton();
  }

  static #createPopups() {
    this.webPanelTooltip = new WebPanelTooltip();
    this.webPanelMenuPopup = new WebPanelMenuPopup();
    this.webPanelPopupNew = new WebPanelPopupNew();
    this.webPanelPopupEdit = new WebPanelPopupEdit();
    this.webPanelPopupMore = new WebPanelPopupMore();
    this.webPanelPopupDelete = new WebPanelPopupDelete();
    this.sidebarMainPopupSettings = new SidebarMainPopupSettings();
    this.sidebarMainMenuPopup = new SidebarMainMenuPopup();

    const mainPopupSet = new XULElement({
      element: document.getElementById("mainPopupSet"),
    });
    mainPopupSet.appendChildren(
      this.webPanelTooltip,
      this.webPanelMenuPopup,
      this.webPanelPopupNew,
      this.webPanelPopupEdit,
      this.webPanelPopupDelete,
      this.sidebarMainMenuPopup,
      this.sidebarMainPopupSettings,
    );
    this.sidebarToolbar.moreButton.appendChild(this.webPanelPopupMore);
  }

  static #createContextMenuItems() {
    this.openLinkAsWebPanelMenuItem = new OpenLinkAsWebPanelMenuItem();
    this.openLinkAsTempWebPanelMenuItem = new OpenLinkAsTempWebPanelMenuItem();
    this.searchInWebPanelMenuItem = new SearchInWebPanelMenuItem();

    const contentAreaContextMenu = new XULElement({
      element: document.getElementById("contentAreaContextMenu"),
    });
    const separator = new XULElement({
      element: document.getElementById("context-sep-open"),
    });
    const contextSearchSelect = new XULElement({
      element: document.getElementById("context-searchselect"),
    });

    contentAreaContextMenu.insertBefore(
      this.openLinkAsWebPanelMenuItem,
      separator,
    );
    contentAreaContextMenu.insertBefore(
      this.openLinkAsTempWebPanelMenuItem,
      separator,
    );
    contentAreaContextMenu.insertAfter(
      this.searchInWebPanelMenuItem,
      contextSearchSelect,
    );
  }
}
