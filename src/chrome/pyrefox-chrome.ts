// Browser-window entry. browser.xhtml loads it after browser-main.js
// (patches/0002). Each ported theme script becomes a module under
// src/chrome/features/ and is listed in FEATURES. Built as one IIFE into
// dist/chrome/content/pyrefox-chrome.js by .opencode/tools/build-chrome.mjs.

import type { Feature } from "./feature";
import { libraryRedirect } from "./features/library-redirect";
import { restart } from "./features/restart";
import { tooltipShadow } from "./features/tooltip-shadow";
import { autocompletePopupStyler } from "./features/autocomplete-popup-styler";
import { uiAnimations } from "./features/ui-animations";
import { sidebarWidth } from "./features/sidebar-width";
import { tabGroupColorPicker } from "./features/tab-group-color-picker";
import { spaceSeparatorRestorer } from "./features/space-separator-restorer";
import { sidebarMainOverflow } from "./features/sidebar-main-overflow";
import { allTabsMenu } from "./features/all-tabs-menu";
import { statusbar } from "./features/statusbar";
import { quickTabsSearch } from "./features/quick-tabs-search";
import { dropToSplit } from "./features/drop-to-split";
import { aboutConfigMultiselect } from "./features/about-config-multiselect";
import { tabGroupFolderToggle } from "./features/tab-group-folder-toggle";
import { openLinkInUnloadedTab } from "./features/open-link-in-unloaded-tab";
import { quickTabs } from "./features/quick-tabs";
import { shortcutCheatsheet } from "./features/shortcut-cheatsheet";
import { secondSidebar } from "./features/second-sidebar";
import { splitViewSeparator } from "./features/split-view-separator";
import { extensionIcons } from "./features/extension-icons";
import { faviconUpgrader } from "./features/favicon-upgrader";
import { commandPalette } from "./features/command-palette/command-palette";
import { workspaces } from "./features/workspaces/workspaces";

const FEATURES: Feature[] = [
  libraryRedirect,
  restart,
  tooltipShadow,
  autocompletePopupStyler,
  uiAnimations,
  sidebarWidth,
  tabGroupColorPicker,
  spaceSeparatorRestorer,
  sidebarMainOverflow,
  allTabsMenu,
  statusbar,
  quickTabsSearch,
  dropToSplit,
  aboutConfigMultiselect,
  tabGroupFolderToggle,
  openLinkInUnloadedTab,
  quickTabs,
  shortcutCheatsheet,
  secondSidebar,
  splitViewSeparator,
  extensionIcons,
  faviconUpgrader,
  commandPalette,
  workspaces,
];

window.addEventListener(
  "load",
  () => {
    for (const f of FEATURES) {
      try {
        f.init(window);
      } catch (e) {
        console.error(`[pyrefox] ${f.name} failed:`, e);
      }
    }
  },
  { once: true },
);
