import { Label } from "./base/elements";
import { PopupPanel } from "./popup_panel";
import { WebPanelController } from "../controllers/web_panel"; // eslint-disable-line no-unused-vars
import { onLeftClick } from "../utils/buttons";
import {
  createCancelButton,
  createDeleteButton,
  createPopupSet,
} from "../utils/xul";

export class WebPanelPopupDelete extends PopupPanel {
  declare deleteButton: ReturnType<typeof createDeleteButton>;
  declare cancelButton: ReturnType<typeof createCancelButton>;
  declare uuid: string;
  declare restoreWebPanelButtonState: (event: Event) => void;

  constructor() {
    super({
      id: "sb2-web-panel-delete",
      classList: ["sb2-popup-with-header"],
    });

    this.deleteButton = createDeleteButton();
    this.cancelButton = createCancelButton();

    this.compose({
      role: "group",
      title: "Delete Web Panel",
      body: [
        createPopupSet(
          // Vaporfox: the theme passed null, which rendered an empty header.
          // "" makes createPopupSet skip the header.
          "",
          [new Label().setText("Are you sure? This action cannot be undone.")],
          { classList: ["sb2-popup-warning"] },
        ),
      ],
      footer: [this.cancelButton, this.deleteButton],
    });
  }

  /**
   *
   * @param {function(string):void} callback
   * @returns {WebPanelPopupDelete}
   */
  listenDeleteButtonClick(callback: (uuid: string) => void) {
    onLeftClick(this.deleteButton, () => {
      callback(this.uuid);
    });
  }

  /**
   *
   * @param {function():void} callback
   * @returns {WebPanelPopupDelete}
   */
  listenCancelButtonClick(callback: () => void) {
    onLeftClick(this.cancelButton, () => {
      callback();
    });
  }

  /**
   *
   * @param {WebPanelController} webPanelController
   */
  // @ts-expect-error -- theme override: params/return differ from Panel.openPopup
  openPopup(webPanelController: WebPanelController) {
    this.uuid = webPanelController.getUUID();

    this.restoreWebPanelButtonState = (event: Event) => {
      if ((event.target as Element | null)?.id !== this.id) {
        return;
      }
      // isActive() returns `tab && tab.selected`; setOpen only tests truthiness.
      webPanelController.button.setOpen(Boolean(webPanelController.isActive()));
      this.removeEventListener("popuphidden", this.restoreWebPanelButtonState);
    };
    this.addEventListener("popuphidden", this.restoreWebPanelButtonState);

    super.openPopup(webPanelController.button);
  }
}
