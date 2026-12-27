/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Pyrefox default prefs, installed to browser/defaults/preferences/.
// libpref loads that directory in reverse alphabetical order
// (pref_CompareFileNames) and the last file wins, so this file is named
// 00-pyrefox.js to load after firefox.js and override its defaults.
// A user's prefs.js / user.js still wins.
//
// This file is the single source of browser prefs. The home-manager module
// (/etc/nixos/modules/home-manager/programs/firefox.nix) sets only per-user
// values that cannot be defaulted here (currently browser.download.dir).
// Left out on purpose:
// - general.config.filename / obscure_value / sandbox_enabled: they exist only
//   to run fx-autoconfig. Pyrefox builds the theme in, so no loader runs.
// - toolkit.legacyUserProfileCustomizations.stylesheets: the theme CSS ships
//   in chrome://pyrefox/ and is registered at startup.
// - browser.download.dir: a per-user path; folderList 1 uses ~/Downloads.
// Type fixes: browser.startup.page is an int (the module wrote "3"), and
// browser.safebrowsing.downloads.remote.url is a string (the module wrote false).

// ---- Theme prefs (theme .documentation/preferences.md) ----
// New tabs and the homepage open about:pyrefoxview (PyrefoxRedirects).
pref("pyrefox.newtab.firefoxview", true);
pref("pyrefox.library.page.enabled", true);
pref("pyrefox.logins.page.enabled", true);
pref("pyrefox.quicktabs.search.enabled", true);
pref("pyrefox.quicktabs.search.key", "S");
pref("pyrefox.quicktabs.search.modifiers", "accel alt");
pref("pyrefox.quicktabs.search.menu", true);
pref("pyrefox.animations.enabled", true);
pref("pyrefox.animations.speed", "0.45s");
pref("pyrefox.shortcuts.button", true);
pref("pyrefox.shortcuts.hotkey", "Ctrl+Alt+K");
pref("pyrefox.dropToSplit.enabled", true);

// ---- From firefox.nix ----
pref("security.allow_unsafe_dangerous_privileged_evil_eval", false);
pref("accessibility.tabfocus_applies_to_xul", true);
pref("app.normandy.enabled", false);
pref("app.normandy.first_run", false);
pref("app.shield.optoutstudies.enabled", false);
pref("browser.aboutConfig.showWarning", false);
pref("browser.bookmarks.restore_default_bookmarks", false);
pref("browser.compactmode.show", true);
// Nova redesign on; the theme's userChrome/userContent override its tokens.
pref("browser.nova.enabled", true);
pref("browser.ctrlTab.sortByRecentlyUsed", true);
pref("browser.discovery.enabled", false);
pref("browser.display.use_system_colors", true);
pref("browser.download.autohideButton", false);
pref("browser.download.folderList", 1);
pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
pref("browser.newtabpage.activity-stream.newtabWallpapers.v2.enabled", false);
pref("browser.privatebrowsing.enable-new-indicator", false);
pref("browser.proton.enabled", true);
pref("browser.proton.places-tooltip.enabled", true);
pref("browser.safebrowsing.downloads.enabled", false);
pref("browser.safebrowsing.downloads.remote.block_dangerous_host", false);
pref("browser.safebrowsing.downloads.remote.block_dangerous", false);
pref("browser.safebrowsing.downloads.remote.block_potentially_unwanted", false);
pref("browser.safebrowsing.downloads.remote.block_uncommon", false);
pref("browser.safebrowsing.downloads.remote.enabled", false);
pref("browser.safebrowsing.downloads.remote.url", "");
pref("browser.safebrowsing.enabled", false);
pref("browser.safebrowsing.malware.enabled", false);
pref("browser.shell.checkDefaultBrowser", false);
pref("browser.startup.blankWindow", false);
pref("browser.startup.page", 3);
pref("browser.startup.preXulSkeletonUI", true);
pref("browser.tabs.hoverPreview.enabled", true);
pref("browser.tabs.splitView.enabled", true);
pref("browser.tabs.tabmanager.enabled", true);
pref("browser.uiCustomization.navBarWhenVerticalTabs", "[ \"alltabs-button\",\"firefox-view-button\",\"sync-button\",\"back-button\",\"forward-button\",\"urlbar-container\",\"unified-extensions-button\"]");
pref("browser.uitour.enabled", false);
pref("browser.urlbar.suggest.calculator", true);
pref("browser.urlbar.suggest.quicksuggest.sponsored", false);
pref("browser.urlbar.unitConversion.enabled", true);
pref("datareporting.healthreport.service.enabled", false);
pref("datareporting.healthreport.uploadEnabled", false);
pref("datareporting.policy.dataSubmissionEnabled", false);
pref("devtools.chrome.enabled", true);
pref("devtools.debugger.prompt-connection", false);
pref("devtools.debugger.remote-enabled", true);
pref("browser.dom.window.dump.enabled", true);
pref("experiments.enabled", true);
pref("experiments.supported", true);
pref("extensions.autoDisableScopes", 0);
pref("extensions.pocket.enabled", false);
pref("extensions.pocket.onSaveRecs", false);
pref("extensions.shield-recipe-client.enabled", false);
pref("general.smoothScroll", true);
pref("gfx.canvas.accelerated", true);
pref("gfx.webrender.all", true);
pref("gfx.webrender.enabled", true);
pref("gfx.webrender.svg-images", true);
pref("layers.acceleration.force-enabled", true);
pref("layout.css.backdrop-filter.enabled", true);
pref("layout.css.cached-scrollbar-styles.enabled", false);
pref("layout.css.color-mix.enabled", true);
pref("layout.css.font-visibility.private", 3);
pref("layout.css.font-visibility.resistFingerprinting", 3);
pref("layout.css.has-selector.enabled", true);
pref("layout.css.light-dark.enabled", true);
pref("layout.css.moz-document.content.enabled", true);
pref("layout.css.moz-outline-radius.enabled", true);
pref("layout.css.xul-box-display-values.content.enabled", true);
pref("layout.css.xul-display-values.content.enabled", true);
pref("layout.css.xul-tree-pseudos.content.enabled", true);
pref("loop.logDomains", false);
pref("media.av1.enabled", true);
pref("media.ffmpeg.vaapi.enabled", true);
pref("media.hardware-video-decoding.force-enabled", true);
pref("media.rdd-ffmpeg.enabled", true);
pref("media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled", false);
pref("network.cookie.cookieBehavior", 1);
pref("privacy.globalprivacycontrol.enabled", true);
pref("privacy.globalprivacycontrol.functionality.enabled", true);
pref("privacy.popups.disable_from_plugins", 0);
pref("privacy.resistFingerprinting", false);
// Fingerprinting Protection (the ETP "Suspected fingerprinters" engine; local,
// in Gecko, unrelated to Safe Browsing). Overrides add to Firefox's defaults,
// which already include CanvasRandomization, EfficientCanvasRandomization,
// NavigatorHWConcurrencyTiered, WebGLRendererConstant and WebGLVendorSanitize.
// Target names: toolkit/components/resistfingerprinting/RFPTargets.inc (161).
// Left out on purpose: JSDateTimeUTC, JSLocale, CSSPrefersColorScheme,
// ReduceTimerPrecision (they change timezone, locale, dark mode and timers).
pref("privacy.fingerprintingProtection", true);
pref("privacy.fingerprintingProtection.pbmode", true);
pref("privacy.fingerprintingProtection.overrides", "+CanvasRandomization,+EfficientCanvasRandomization,+CanvasExtractionFromThirdPartiesIsBlocked,+WebGLRandomization,+WebGLVendorSanitize,+WebGLRendererConstant,+WebGLRenderInfo,+AudioContext,+AudioSampleRate,+NavigatorHWConcurrencyTiered,+MediaDevices,+MediaCapabilities,+FontVisibilityLangPack,+JSMathFdlibm,+ScreenAvailToResolution,+MaxTouchPointsCollapse");
// Sites that need exact canvas/WebGL output (design tools): randomization off.
pref("privacy.fingerprintingProtection.granularOverrides", "[{\"firstPartyDomain\":\"figma.com\",\"overrides\":\"-CanvasRandomization,-EfficientCanvasRandomization,-CanvasExtractionFromThirdPartiesIsBlocked,-WebGLRandomization\"},{\"firstPartyDomain\":\"canva.com\",\"overrides\":\"-CanvasRandomization,-EfficientCanvasRandomization,-CanvasExtractionFromThirdPartiesIsBlocked,-WebGLRandomization\"},{\"firstPartyDomain\":\"photopea.com\",\"overrides\":\"-CanvasRandomization,-EfficientCanvasRandomization,-CanvasExtractionFromThirdPartiesIsBlocked,-WebGLRandomization\"}]");
pref("sidebar.revamp", true);
pref("sidebar.verticalTabs", true);
pref("svg.context-properties.content.enabled", true);
pref("toolkit.tabbox.switchByScrolling", false);
pref("toolkit.telemetry.archive.enabled", false);
pref("toolkit.telemetry.enabled", false);
pref("toolkit.telemetry.unified", false);
pref("ui.systemUsesDarkTheme", 1);
// Find highlight (about:preferences search, findbar "Highlight All", SELECTION_FIND).
// The engine default is violet #ef0fff; use neutral gray to match the monochrome selection.
pref("ui.textHighlightBackground", "#6e6e6e");
pref("ui.textHighlightForeground", "#ffffff");
pref("dom.webgpu.workers.enabled", true);
pref("dom.webgpu.enabled", true);
pref("gfx.webgpu.force-enabled", true);
pref("widget.dmabuf.force-enabled", true);
pref("widget.gtk.rounded-bottom-corners.enabled", true);
pref("widget.content.gtk-theme-override", "sharabha-gtk-theme");
pref("widget.use-xdg-desktop-portal", true);
pref("widget.use-xdg-desktop-portal.mime-handler", true);
pref("xpinstall.signatures.required", false);
pref("extensions.webextensions.restrictedDomains", " ");

// Performance (RapidFox "medium" preset, as in firefox.nix)
pref("browser.preferences.defaultPerformanceSettings.enabled", false);
pref("network.http.max-connections", 1800);
pref("network.http.max-persistent-connections-per-server", 8);
pref("network.http.max-urgent-start-excessive-connections-per-host", 5);
pref("network.http.request.max-start-delay", 5);
pref("network.http.pacing.requests.enabled", false);
pref("network.http.pacing.requests.burst", 32);
pref("network.http.pacing.requests.min-parallelism", 10);
pref("network.http.speculative-parallel-limit", 0);
pref("network.dnsCacheExpiration", 600);
pref("network.dnsCacheExpirationGracePeriod", 120);
pref("network.dnsCacheEntries", 10000);
pref("network.ssl_tokens_cache_capacity", 32768);
pref("network.dns.disablePrefetch", true);
pref("network.dns.disablePrefetchFromHTTPS", true);
pref("network.prefetch-next", false);
pref("network.predictor.enabled", false);
pref("network.predictor.enable-prefetch", false);
pref("browser.urlbar.speculativeConnect.enabled", false);
pref("browser.places.speculativeConnect.enabled", false);
pref("javascript.options.mem.high_water_mark", 128);
pref("browser.cache.disk.enable", true);
pref("browser.cache.disk.capacity", 2097152);
pref("browser.cache.disk.smart_size.enabled", false);
pref("browser.cache.disk.metadata_memory_limit", 16384);
pref("browser.cache.memory.capacity", 65536);
pref("browser.cache.memory.max_entry_size", 32768);
pref("browser.cache.max_shutdown_io_lag", 100);
pref("image.mem.max_decoded_image_kb", 512000);
pref("image.cache.size", 10485760);
pref("image.mem.decode_bytes_at_a_time", 65536);
pref("image.mem.shared.unmap.min_expiration_ms", 90000);
pref("media.memory_cache_max_size", 524288);
pref("media.memory_caches_combined_limit_kb", 2097152);
pref("media.cache_readahead_limit", 600);
pref("media.cache_resume_threshold", 300);
pref("browser.sessionstore.interval", 60000);
pref("browser.sessionhistory.max_total_viewers", 10);
pref("browser.sessionstore.max_tabs_undo", 10);
pref("browser.sessionstore.max_entries", 10);
pref("gfx.webrender.compositor", true);
pref("gfx.webrender.precache-shaders", true);
pref("gfx.canvas.accelerated.cache-items", 32768);
pref("gfx.canvas.accelerated.cache-size", 4096);
pref("gfx.canvas.max-size", 16384);
pref("webgl.max-size", 16384);
pref("ui.submenuDelay", 0);
pref("dom.element.animate.enabled", true);
pref("apz.overscroll.enabled", false);
pref("general.smoothScroll.msdPhysics.enabled", false);
pref("general.smoothScroll.currentVelocityWeighting", 0);
pref("general.smoothScroll.stopDecelerationWeighting", 1);
pref("general.smoothScroll.mouseWheel.durationMaxMS", 150);
pref("general.smoothScroll.mouseWheel.durationMinMS", 50);
pref("mousewheel.min_line_scroll_amount", 15);
pref("mousewheel.scroll_series_timeout", 10);
pref("dom.ipc.processCount", 4);
pref("dom.ipc.keepProcessesAlive.web", 2);
pref("accessibility.force_disabled", 1);
pref("dom.media.webcodecs.h265.enabled", true);
// Debug: verbose console logging from the pyrefox chrome features (second sidebar,
// memory watchdog, home/new-tab redirects). Off by default; enable only when diagnosing.
pref("pyrefox.debug.verbose", false);
