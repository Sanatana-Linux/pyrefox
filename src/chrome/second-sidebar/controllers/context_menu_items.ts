import { BrowserElements } from "../browser_elements";
import { ScriptSecurityManagerWrapper, SearchService } from "../wrappers/services";
import { SidebarControllers } from "../sidebar_controllers";
import { SidebarElements } from "../sidebar_elements";
import type { Controllers, Elements } from "./types";

// Resolved per call to avoid the sidebar_controllers import cycle.
const controllers = () => SidebarControllers as unknown as Controllers;
const elements = () => SidebarElements as unknown as Elements;

// Gecko's nsContextMenu instance, a browser-window global.
interface GContextMenu {
  onSaveableLink: boolean;
  selectedText: string;
  linkTextStr: string;
  linkURL: string;
  showItem(id: string, show: boolean): void;
  shouldShowSeparator(id: string): boolean;
}
const contextMenu = () =>
  (globalThis as unknown as { gContextMenu: GContextMenu }).gContextMenu;

export class ContextMenuItemsController {
  searchQuery: string;

  constructor() {
    this.#setupListeners();
    this.searchQuery = "";
  }

  #setupListeners() {
    BrowserElements.contentAreaContextMenu.addEventListener(
      "popupshowing",
      (event: Event) => {
        if (event.target !== event.currentTarget) return;
        this.#onPopupShowing();
      },
    );

    elements().openLinkAsWebPanelMenuItem.addEventListener("command", () =>
      this.#openLinkAsWebPanel(),
    );

    elements().openLinkAsTempWebPanelMenuItem.addEventListener(
      "command",
      () => this.#openLinkAsWebPanel(true),
    );

    elements().searchInWebPanelMenuItem.addEventListener(
      "command",
      async () => await this.#searchInWebPanel(),
    );
  }

  #onPopupShowing() {
    const gContextMenu = contextMenu();
    const hideLinkItems = !gContextMenu.onSaveableLink;
    elements().openLinkAsWebPanelMenuItem.toggleHidden(hideLinkItems);
    elements().openLinkAsTempWebPanelMenuItem.toggleHidden(hideLinkItems);
    gContextMenu.showItem(
      "context-sep-open",
      gContextMenu.shouldShowSeparator("context-sep-open"),
    );

    this.searchQuery = gContextMenu.selectedText || gContextMenu.linkTextStr;
    elements().searchInWebPanelMenuItem.setSearchQuery(this.searchQuery);
  }

  #openLinkAsWebPanel(temporary = false) {
    const url = contextMenu().linkURL;
    controllers().webPanelNewController.createWebPanel(
      url,
      ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID,
      temporary,
    );
  }

  async #searchInWebPanel() {
    const url = await SearchService.getDefaulSubmissionUrl(this.searchQuery);
    if (url === null) return;
    controllers().webPanelNewController.createWebPanel(
      url,
      ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID,
      true,
    );
  }
}
