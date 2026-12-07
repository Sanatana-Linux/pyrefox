import { debugLog } from "../../utils/log";
import { CustomizableUIWrapper } from "../../wrappers/customizable_ui";
import { ToolbarButton } from "./toolbar_button";
import { XULElement } from "./xul_element";

// The #sb2-main toolbar area. New panel widgets fall back to its end when the
// "new-web-panel" widget has been removed from every area.
const SIDEBAR_MAIN_AREA = "sb2-main";
const NEW_WEB_PANEL_WIDGET = "new-web-panel";

export interface WidgetParams {
  id: string;
  classList?: string[];
  label?: string;
  tooltipText?: string;
  iconURL?: string;
  open?: boolean;
  unloaded?: boolean;
  context?: string | null;
  position?: "before" | "after" | null;
}

export class Widget {
  #readyCleanups = new Set<() => void>();
  #removed = false;

  #clearReadyCallbacks = (): void => {
    this.#removed = true;
    for (const cleanup of this.#readyCleanups) {
      cleanup();
    }
    this.#readyCleanups.clear();
  };

  id: string;
  classList: string[];
  label: string | undefined;
  tooltipText: string | undefined;
  iconURL: string | undefined;
  open: boolean;
  disabled: boolean;
  unloaded: boolean;
  context: string | null;
  onClick: ((event: MouseEvent) => void) | null;
  wrapper: ReturnType<typeof CustomizableUIWrapper.createWidget> | undefined;

  constructor({
    id,
    classList = [],
    label,
    tooltipText,
    iconURL,
    open = false,
    unloaded = true,
    context = null,
    position = null,
  }: WidgetParams) {
    this.id = id;
    this.classList = classList;
    this.label = label;
    this.tooltipText = tooltipText;
    this.iconURL = iconURL;
    this.open = open;
    this.disabled = false;
    this.unloaded = unloaded;
    this.context = context;
    this.onClick = null;
    window.addEventListener("unload", this.#clearReadyCallbacks, {
      once: true,
    });
    try {
      this.wrapper = CustomizableUIWrapper.createWidget({
        id,
        onCreated: async (element: HTMLElement) => {
          debugLog(`Widget ${id} was created`);
          this.#setup(new ToolbarButton({ element, classList }));
        },
        onClick: async (event: MouseEvent) => {
          if (this.onClick) {
            this.onClick(event);
          }
        },
      });
    } catch {
      debugLog(`Widget ${id} is already created`);
      // Pyrefox: the theme called #setup(this.button) directly, which threw
      // when this window's button did not exist yet. Wait for it instead.
      const button = this.button;
      if (button) {
        this.#setup(button);
      } else {
        this.doWhenButtonReady(() => this.#setup(this.button!));
      }
    }
    if (position) {
      this.#placeRelativeToNewButton(position);
    }
  }

  // Pyrefox: the theme read placement.area without a null check, so it threw
  // when the "new-web-panel" button had been removed in customize mode.
  #placeRelativeToNewButton(position: "before" | "after"): void {
    const placement =
      CustomizableUIWrapper.getPlacementOfWidget(NEW_WEB_PANEL_WIDGET);
    if (!placement) {
      CustomizableUIWrapper.addWidgetToArea(this.id, SIDEBAR_MAIN_AREA);
      return;
    }
    CustomizableUIWrapper.addWidgetToArea(
      this.id,
      placement.area,
      placement.position + (position === "before" ? 0 : 1),
    );
  }

  get button(): ToolbarButton | null {
    const widget = CustomizableUIWrapper.getWidget(this.id);
    if (!widget) {
      return null;
    }
    const instance = widget.forWindow(window);
    if (!instance) {
      return null;
    }
    return new ToolbarButton({
      element: instance.node,
      classList: this.classList,
    });
  }

  // Pyrefox: false or null instead of throwing when the button is missing.
  get isWrapped(): boolean {
    const parent = this.button?.parentElement ?? null;
    return parent !== null && parent.tagName === "toolbarpaletteitem";
  }

  get parentElement(): XULElement | null {
    return this.button?.parentElement ?? null;
  }

  #setup(button: ToolbarButton): void {
    button.setBadged(true);
    button.setOpen(this.open);
    button.setUnloaded(this.unloaded);
    if (this.disabled) {
      button.setDisabled(true);
    }
    if (this.iconURL) {
      button.setIcon(this.iconURL);
    }
    if (this.label) {
      button.setLabel(this.label);
    }
    if (this.tooltipText) {
      button.setTooltipText(this.tooltipText);
    }
    if (this.context) {
      button.setContext(this.context);
    }
  }

  addEventListener(event: string, callback: (event: MouseEvent) => void): this {
    return this.doWhenButtonReady(() => {
      this.button!.addEventListener(event, callback);
    });
  }

  setIcon(iconURL: string): this {
    return this.doWhenButtonReady(() => {
      this.iconURL = iconURL;
      this.button!.setIcon(iconURL);
    });
  }

  setLabel(text: string): this {
    this.doWhenButtonReady(() => {
      this.label = text;
      this.button!.setLabel(text);
    });
    return this;
  }

  setTooltipText(text: string): this {
    this.doWhenButtonReady(() => {
      this.tooltipText = text;
      this.button!.setTooltipText(text);
    });
    return this;
  }

  isUnloaded(): boolean {
    return this.unloaded;
  }

  setUnloaded(value: boolean): this {
    this.doWhenButtonReady(() => {
      this.unloaded = value;
      this.button!.setUnloaded(value);
    });
    return this;
  }

  isOpen(): boolean {
    return this.open;
  }

  setOpen(value: boolean): this {
    this.doWhenButtonReady(() => {
      this.open = value;
      this.button!.setOpen(value);
    });
    return this;
  }

  isDisabled(): boolean {
    return this.disabled;
  }

  // Pyrefox: the theme stored the value in this.open, so disabling a widget
  // also marked it open.
  setDisabled(value: boolean): this {
    this.doWhenButtonReady(() => {
      this.disabled = value;
      this.button!.setDisabled(value);
    });
    return this;
  }

  setAttribute(name: string, value: string | number | boolean): this {
    this.doWhenButtonReady(() => {
      this.button!.setAttribute(name, value);
    });
    return this;
  }

  removeAttribute(name: string): this {
    this.doWhenButtonReady(() => {
      this.button!.removeAttribute(name);
    });
    return this;
  }

  getXUL(): HTMLElement | undefined {
    return this.button?.getXUL();
  }

  remove(): this {
    this.#clearReadyCallbacks();
    window.removeEventListener("unload", this.#clearReadyCallbacks);
    CustomizableUIWrapper.destroyWidget(this.id);
    return this;
  }

  doWhenButtonReady(callback: () => void): this {
    if (this.#removed) return this;
    let retries = 0;
    const maxRetries = 50;
    const cleanup = () => clearInterval(interval);
    const interval = setInterval(() => {
      if (!this.button) {
        retries++;
        if (retries >= maxRetries) {
          clearInterval(interval);
          this.#readyCleanups.delete(cleanup);
          console.warn(
            `Widget ${this.id}: button never became ready after ${maxRetries} attempts`,
          );
        }
        return;
      }
      cleanup();
      this.#readyCleanups.delete(cleanup);
      callback();
    }, 100);
    this.#readyCleanups.add(cleanup);
    return this;
  }

  doWhenBadgeStackReady(callback: (badgeStack: Element) => void): this {
    return this.doWhenButtonReady(() => {
      const button = this.button!;
      const onReady = () => {
        const badgeStack = button.getBadgeStackXUL();
        if (!badgeStack) return;
        cleanup();
        this.#readyCleanups.delete(cleanup);
        callback(badgeStack);
      };
      const observer = new MutationObserver(onReady);
      const cleanup = () => observer.disconnect();
      this.#readyCleanups.add(cleanup);
      // Firefox renders a button's children only after insertion or popup opening.
      observer.observe(button.element, { childList: true });
      onReady();
    });
  }
}
