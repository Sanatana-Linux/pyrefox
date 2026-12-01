import { HBox, Header, Label, MozButton, VBox } from "../xul/base/elements";
import { Input } from "../xul/base/input";
import { MenuList } from "../xul/base/menulist";
import { ToolbarButton } from "../xul/base/toolbar_button";
import { XULElement } from "../xul/base/xul_element";
import { ZoomManagerWrapper } from "../wrappers/services";

// defineElement() returns classes as values; these name their instance types.
type HBoxElement = InstanceType<typeof HBox>;
type VBoxElement = InstanceType<typeof VBox>;
type MozButtonElement = InstanceType<typeof MozButton>;

export function createSubviewButton(
  text: string,
  {
    id = null,
    tooltipText = null,
    type = null,
  }: { id?: string | null; tooltipText?: string | null; type?: string | null } = {},
): ToolbarButton {
  const button = new ToolbarButton({
    id,
    classList: ["subviewbutton"],
  })
    .setLabel(text);
  // Vaporfox: the theme always called setType(type), so buttons without a
  // type got type="null".
  if (type) {
    button.setType(type);
  }
  if (tooltipText) {
    button.setTooltipText(tooltipText);
  }
  return button;
}

export function createSubviewIconicButton(
  iconURL: string,
  { id = null, tooltipText = null }: { id?: string | null; tooltipText?: string | null } = {},
): ToolbarButton {
  const button = new ToolbarButton({
    id,
    classList: ["subviewbutton", "subviewbutton-iconic", "sb2-button-iconic"],
  }).setIcon(iconURL);
  if (tooltipText) {
    button.setTooltipText(tooltipText);
  }
  return button;
}

export function createInput({
  id = null,
  type = "text",
  placeholder = null,
}: { id?: string | null; type?: string; placeholder?: string | null } = {}): Input {
  const input = new Input({ id }).setType(type);
  if (placeholder !== null) {
    input.setPlaceholder(placeholder);
  }
  return input;
}

export function createZoomButtons(
  zoomOutButton: ToolbarButton,
  resetZoomButton: ToolbarButton,
  zoomInButton: ToolbarButton,
): HBoxElement {
  return new HBox({ id: "sb2-zoom-buttons" }).appendChildren(
    zoomOutButton,
    resetZoomButton,
    zoomInButton,
  );
}

export function updateZoomButtons(
  zoom: number,
  zoomOutButton: ToolbarButton,
  resetZoomButton: ToolbarButton,
  zoomInButton: ToolbarButton,
): void {
  resetZoomButton
    .setLabel((zoom * 100).toFixed(0) + "%")
    .setDisabled(zoom === 1);
  zoomInButton.setDisabled(zoom >= ZoomManagerWrapper.MAX);
  zoomOutButton.setDisabled(zoom <= ZoomManagerWrapper.MIN);
}

export function createMozButton(label: string, type: string | null = null): MozButtonElement {
  const button = new MozButton({
    classList: ["button-background"],
  }).setLabel(label);
  if (type !== null) button.setType(type);
  return button;
}

export function createCreateButton(): MozButtonElement {
  return createMozButton("Create", "primary");
}

export function createSaveButton(): MozButtonElement {
  return createMozButton("Save", "primary");
}

export function createDeleteButton(): MozButtonElement {
  return createMozButton("Delete", "destructive");
}

export function createCancelButton(): MozButtonElement {
  return createMozButton("Cancel");
}

export function createPopupGroup(text: string, element: XULElement): HBoxElement {
  return new HBox({
    classList: ["sb2-popup-group"],
  }).appendChildren(new Label().setText(text), element);
}

export function createPopupSet(
  text: string,
  elements: XULElement[],
  { classList = [] }: { classList?: string[] } = {},
): VBoxElement {
  const vbox = new VBox({ classList: ["sb2-popup-set", ...classList] });
  if (text !== "") vbox.appendChild(createPopupSetHeader(text));
  vbox.appendChild(createPopupSetBody(elements));
  return vbox;
}

export function createPopupSetHeader(text: string): Header {
  return new Header(1, { classList: ["sb2-popup-set-header"] }).setText(text);
}

export function createPopupSetBody(elements: XULElement[]): VBoxElement {
  return new VBox({
    classList: ["sb2-popup-set-body"],
  }).appendChildren(...elements);
}

export function createPopupHeaderGroup(level: number, text: string, element: XULElement): HBoxElement {
  return new HBox({
    classList: ["sb2-popup-group"],
  }).appendChildren(new Header(level).setText(text), element);
}

export function createPopupRow(...elements: XULElement[]): HBoxElement {
  return new HBox({
    classList: ["sb2-popup-row"],
  }).appendChildren(...elements);
}

export function createMenuList({
  id = null,
  classList = [],
}: { id?: string | null; classList?: string[] } = {}): MenuList {
  return new MenuList({ id, classList: ["sb2-popup-menu-list", ...classList] });
}
