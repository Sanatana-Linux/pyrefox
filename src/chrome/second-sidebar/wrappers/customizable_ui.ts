export interface WidgetInstance {
  node: HTMLElement;
}

export interface Widget {
  instances: WidgetInstance[];
  forWindow(window: Window): WidgetInstance;
}

interface AreaProperties {
  type: string;
  defaultCollapsed: boolean;
  overflowable: boolean;
  defaultPlacements: string[];
}

interface WidgetProperties {
  id: string;
  type?: string;
  localized?: boolean;
  onCreated?: (node: HTMLElement) => void;
  onClick?: (event: MouseEvent) => void;
}

interface CustomizableUIT {
  registerArea(id: string, properties: AreaProperties): void;
  registerToolbarNode(node: Element): void;
  createWidget(properties: WidgetProperties): Widget | null;
  getWidget(id: string): Widget | null;
  destroyWidget(id: string): void;
  addWidgetToArea(id: string, area: string, position?: number): void;
  getPlacementOfWidget(id: string): { area: string; position: number } | null;
}

export class CustomizableUIWrapper {
  static TYPE_TOOLBAR = "toolbar";
  static TYPE_PANEL = "panel";

  static get #CUI(): CustomizableUIT | null {
    try {
      // A lazy getter on the browser window; absent in other windows.
      const CustomizableUI = (window as unknown as { CustomizableUI?: CustomizableUIT })
        .CustomizableUI;
      if (typeof CustomizableUI !== "undefined") return CustomizableUI;
      return null;
    } catch { return null; }
  }

  static registerArea(
    id: string,
    {
      type = this.TYPE_TOOLBAR,
      defaultCollapsed = false,
      overflowable = false,
      defaultPlacements = [],
    }: Partial<AreaProperties> = {},
  ): void {
    if (!this.#CUI) return;
    this.#CUI.registerArea(id, {
      type,
      defaultCollapsed,
      overflowable,
      defaultPlacements,
    });
  }

  static registerToolbarNode(node: Element): void {
    if (!this.#CUI) return;
    this.#CUI.registerToolbarNode(node);
  }

  static createWidget({
    id,
    type = "button",
    localized = false,
    onCreated,
    onClick,
  }: WidgetProperties): Widget | null {
    if (!this.#CUI) return null;
    return this.#CUI.createWidget({
      id,
      type,
      localized,
      onCreated,
      onClick,
    });
  }

  static getWidget(id: string): Widget | null {
    if (!this.#CUI) return null;
    return this.#CUI.getWidget(id);
  }

  static destroyWidget(id: string): void {
    if (!this.#CUI) return;
    this.#CUI.destroyWidget(id);
  }

  static addWidgetToArea(id: string, area: string, position?: number): void {
    if (!this.#CUI) return;
    this.#CUI.addWidgetToArea(id, area, position);
  }

  static getPlacementOfWidget(id: string): { area: string; position: number } | null {
    if (!this.#CUI) return null;
    return this.#CUI.getPlacementOfWidget(id);
  }
}
