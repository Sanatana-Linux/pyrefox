import { ScriptSecurityManagerWrapper } from "../wrappers/services";
import { Toggle, ToolbarSeparator } from "./base/elements";
import { onLeftClick } from "../utils/buttons";
import { PopupPanel } from "./popup_panel";
import {
  applyContainerColor,
  fillContainerMenuList,
} from "../utils/containers";
import {
  createCancelButton,
  createCreateButton,
  createInput,
  createMenuList,
  createPopupGroup,
  createPopupRow,
  createPopupSet,
} from "../utils/xul";
import type { Widget } from "./base/widget";
import type { XULElement } from "./base/xul_element";

export class WebPanelPopupNew extends PopupPanel {
  declare input: ReturnType<typeof createInput>;
  declare containerMenuList: ReturnType<typeof createMenuList>;
  declare temporaryToggle: InstanceType<typeof Toggle>;
  declare saveButton: ReturnType<typeof createCreateButton>;
  declare cancelButton: ReturnType<typeof createCancelButton>;

  constructor() {
    super({
      id: "sb2-web-panel-new",
      classList: ["sb2-popup-with-header"],
    });

    this.input = createInput({ placeholder: "Web page URL" });
    this.containerMenuList = createMenuList({ id: "sb2-container-menu-list" });
    this.temporaryToggle = new Toggle();

    this.saveButton = createCreateButton();
    this.cancelButton = createCancelButton();

    this.compose({
      role: "group",
      title: "New Web Panel",
      body: [
        createPopupSet("", [
          createPopupRow(this.input),
          new ToolbarSeparator(),
          createPopupGroup("Multi-Account Container", this.containerMenuList),
          new ToolbarSeparator(),
          createPopupGroup("Temporary", this.temporaryToggle),
        ]),
      ],
      footer: [this.cancelButton, this.saveButton],
    });

    this.addEventListener("popupshown", () => {
      this.input.focus();
    });
  }

  /**
   *
   * @param {function(string):void} callback
   * @returns {WebPanelPopupNew}
   */
  listenSaveButtonClick(
    callback: (url: string, userContextId: string, temporary: boolean) => void,
  ) {
    this.input.addEventListener("keyup", (e: Event) => {
      const event = e as KeyboardEvent;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Enter" || event.keyCode === 13) {
        callback(
          this.input.getValue(),
          this.containerMenuList.getValue(),
          this.temporaryToggle.getPressed(),
        );
      }
    });
    onLeftClick(
      this.saveButton,
      () => {
        callback(
          this.input.getValue(),
          this.containerMenuList.getValue(),
          this.temporaryToggle.getPressed(),
        );
      },
      { preventDefault: true, stopPropagation: true },
    );
  }

  /**
   *
   * @param {function(string):void} callback
   * @returns {WebPanelPopupNew}
   */
  listenCancelButtonClick(callback: (url: string) => void) {
    onLeftClick(this.cancelButton, () => {
      callback(this.input.getValue());
    });
  }

  /**
   *
   * @param {XULElement | Widget} target
   * @param {string} suggest
   * @returns {WebPanelPopupNew}
   */
  openPopup(target: XULElement | Widget, suggest: string) {
    this.input.setValue(suggest);

    fillContainerMenuList(this.containerMenuList);
    // The theme passes the numeric id; the DOM stringifies it. Cast is type-only.
    this.containerMenuList.setValue(
      ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID as unknown as string,
    );
    applyContainerColor(
      ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID,
      this.containerMenuList.getXUL(),
    );

    this.temporaryToggle.setPressed(false);

    return super.openPopup(target);
  }
}
