import { debugLog } from "../utils/log";
// Consolidated module — merged from the former settings/*.mjs files.
import { PreferencesWrapper } from "../wrappers/services";

export class Settings {
  /** Parses the JSON stored in `pref`; the caller states the expected shape. */
  static load<T = unknown>(pref: string): T | null {
    const value: T | null = PreferencesWrapper.prefHasUserValue(pref)
      ? JSON.parse(PreferencesWrapper.getStringPref(pref))
      : null;
    debugLog(`Loaded pref "${pref}":`, value);
    return value;
  }

  static save(pref: string, value: unknown): void {
    debugLog(`Saving pref "${pref}":`, value);
    PreferencesWrapper.setStringPref(pref, JSON.stringify(value));
  }
}

const PREF = "second-sidebar.settings";

/**
 * Schema version stamped into the saved settings. Bump when the meaning of a
 * stored value changes so load() can migrate old profiles exactly once.
 *
 * v2: padding default changed from the fixed "xxsmall" space token to
 * "default" (match the tab strip's --tab-margin-inline-inner inset). Profiles
 * carrying the old default are migrated; a deliberately re-chosen "xxsmall"
 * saved under v2 or later is left alone.
 */
const SETTINGS_VERSION = 2;

export interface SidebarSettingsObject {
  position: string;
  padding: string;
  newWebPanelPosition: string;
  defaultFloatingOffset: string;
  autoHideBackButton: boolean;
  autoHideForwardButton: boolean;
  containerBorder: string;
  tooltip: string;
  tooltipFullUrl: boolean;
  autoHideSidebar: boolean;
  autoHideSidebarBehavior: string;
  sidebarWidgetHideWebPanel: boolean;
  sidebarWidgetShortcut: string;
  lastWebPanelShortcut: string;
  hideSidebarAnimated: boolean;
  hideToolbarAnimated: boolean;
  enableSidebarBoxHint: boolean;
}

export class SidebarSettings {
  declare position: string;
  declare padding: string;
  declare newWebPanelPosition: string;
  declare defaultFloatingOffset: string;
  declare autoHideBackButton: boolean;
  declare autoHideForwardButton: boolean;
  declare containerBorder: string;
  declare autoHideSidebar: boolean;
  declare autoHideSidebarBehavior: string;
  declare sidebarWidgetHideWebPanel: boolean;
  declare sidebarWidgetShortcut: string;
  declare lastWebPanelShortcut: string;
  declare tooltip: string;
  declare tooltipFullUrl: boolean;
  declare hideSidebarAnimated: boolean;
  declare hideToolbarAnimated: boolean;
  declare enableSidebarBoxHint: boolean;

  constructor({
    position = "right",
    padding = "default",
    newWebPanelPosition = "before",
    defaultFloatingOffset = "small",
    autoHideBackButton = false,
    autoHideForwardButton = false,
    containerBorder = "left",
    tooltip = "titleandurl",
    tooltipFullUrl = false,
    autoHideSidebar = false,
    autoHideSidebarBehavior = "inline",
    sidebarWidgetHideWebPanel = false,
    sidebarWidgetShortcut = "",
    lastWebPanelShortcut = "",
    hideSidebarAnimated = true,
    hideToolbarAnimated = true,
    enableSidebarBoxHint = false,
  }: Partial<SidebarSettingsObject>) {
    this.position = position;
    this.padding = padding;
    this.newWebPanelPosition = newWebPanelPosition;
    this.defaultFloatingOffset = defaultFloatingOffset;
    this.autoHideBackButton = autoHideBackButton;
    this.autoHideForwardButton = autoHideForwardButton;
    this.containerBorder = containerBorder;
    this.autoHideSidebar = autoHideSidebar;
    this.autoHideSidebarBehavior = autoHideSidebarBehavior;
    this.sidebarWidgetHideWebPanel = sidebarWidgetHideWebPanel;
    this.sidebarWidgetShortcut = sidebarWidgetShortcut;
    this.lastWebPanelShortcut = lastWebPanelShortcut;
    this.tooltip = tooltip;
    this.tooltipFullUrl = tooltipFullUrl;
    this.hideSidebarAnimated = hideSidebarAnimated;
    this.hideToolbarAnimated = hideToolbarAnimated;
    this.enableSidebarBoxHint = enableSidebarBoxHint;
  }

  static load(): SidebarSettings {
    const pref =
      Settings.load<Partial<SidebarSettingsObject> & { settingsVersion?: number }>(PREF) ?? {};
    const version = Number(pref.settingsVersion ?? 1);
    if (version < 2 && pref.padding === "xxsmall") {
      // Legacy default: the old code force-persisted "xxsmall" (2px) on every
      // profile, so it cannot be told apart from an explicit choice made
      // before "Same as Tabs" existed. Treat it as the new default.
      pref.padding = "default";
    }
    return new SidebarSettings(pref);
  }

  save(): void {
    Settings.save(PREF, {
      settingsVersion: SETTINGS_VERSION,
      position: this.position,
      padding: this.padding,
      newWebPanelPosition: this.newWebPanelPosition,
      defaultFloatingOffset: this.defaultFloatingOffset,
      autoHideBackButton: this.autoHideBackButton,
      autoHideForwardButton: this.autoHideForwardButton,
      containerBorder: this.containerBorder,
      tooltip: this.tooltip,
      tooltipFullUrl: this.tooltipFullUrl,
      autoHideSidebar: this.autoHideSidebar,
      autoHideSidebarBehavior: this.autoHideSidebarBehavior,
      sidebarWidgetHideWebPanel: this.sidebarWidgetHideWebPanel,
      sidebarWidgetShortcut: this.sidebarWidgetShortcut,
      lastWebPanelShortcut: this.lastWebPanelShortcut,
      hideSidebarAnimated: this.hideSidebarAnimated,
      hideToolbarAnimated: this.hideToolbarAnimated,
      enableSidebarBoxHint: this.enableSidebarBoxHint,
    });
  }
}
