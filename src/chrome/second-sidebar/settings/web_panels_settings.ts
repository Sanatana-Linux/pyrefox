// Consolidated module — merged from the former settings/*.mjs files.
import { Settings } from "./settings";
import { WebPanelSettings, type WebPanelSettingsObject } from "./web_panel_settings";

const PREF = "second-sidebar.web-panels";

export class WebPanelsSettings {
  #webPanels: WebPanelSettings[] = [];

  constructor(webPanels: WebPanelSettings[]) {
    this.#webPanels = webPanels;
  }

  get webPanels(): WebPanelSettings[] {
    return this.#webPanels;
  }

  static load(sidebarPosition: string, defaultFloatingOffset: string): WebPanelsSettings {
    const pref = Settings.load<WebPanelSettingsObject[]>(PREF) ?? [];

    return new WebPanelsSettings(
      pref.map((webPanelPref) =>
        WebPanelSettings.fromObject(
          sidebarPosition,
          `var(--space-${defaultFloatingOffset})`,
          webPanelPref,
        ),
      ),
    );
  }

  save(): void {
    Settings.save(
      PREF,
      this.#webPanels.map((webPanel) => webPanel.toObject()),
    );
  }
}

export interface WebPanelStateObject {
  uuid: string;
  lastUrl: string | null;
}

export class WebPanelState {
  declare uuid: string;
  declare lastUrl: string | null;

  constructor(uuid: string, { lastUrl = null }: { lastUrl?: string | null } = {}) {
    this.uuid = uuid;
    this.lastUrl = lastUrl;
  }

  static fromObject(object: Partial<WebPanelStateObject> & { uuid: string }): WebPanelState {
    return new WebPanelState(object.uuid, {
      lastUrl: object.lastUrl,
    });
  }

  toObject(): WebPanelStateObject {
    return {
      uuid: this.uuid,
      lastUrl: this.lastUrl,
    };
  }
}

const PREF_STATE = "second-sidebar.web-panels-state";

export class WebPanelsState {
  declare webPanelsState: WebPanelState[];

  constructor(webPanelsState: WebPanelState[]) {
    this.webPanelsState = webPanelsState;
  }

  static load(): WebPanelsState {
    const pref = Settings.load<WebPanelStateObject[]>(PREF_STATE) ?? [];

    return new WebPanelsState(
      pref.map((webPanelStatePref) =>
        WebPanelState.fromObject(webPanelStatePref),
      ),
    );
  }

  save(): void {
    Settings.save(
      PREF_STATE,
      this.webPanelsState.map((webPanelState) => webPanelState.toObject()),
    );
  }
}
