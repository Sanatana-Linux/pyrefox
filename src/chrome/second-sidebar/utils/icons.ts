import { debugLog } from "./log";
import { FaviconsWrapper, NetUtilWrapper } from "../wrappers/services";
const PREDEFINED_ICONS: Record<string, string> = {
  "about:newtab": "chrome://branding/content/icon32.png",
  "about:home": "chrome://branding/content/icon32.png",
  "about:welcome": "chrome://branding/content/icon32.png",
  "about:privatebrowsing": "chrome://browser/skin/privatebrowsing/favicon.svg",
  "about:debugging": "chrome://global/skin/icons/developer.svg",
  "about:config": "chrome://global/skin/icons/settings.svg",
  "about:processes": "chrome://global/skin/icons/performance.svg",
  "about:addons": "chrome://mozapps/skin/extensions/extension.svg",
  "about:settings": "chrome://global/skin/icons/settings.svg",
  "about:preferences": "chrome://global/skin/icons/settings.svg",
  "chrome://browser/content/preferences/preferences.xhtml":
    "chrome://global/skin/icons/settings.svg",
  "chrome://browser/content/places/bookmarksSidebar.xhtml":
    "chrome://browser/skin/bookmark.svg",
  "about:downloads": "chrome://browser/skin/downloads/downloads.svg",
  "chrome://browser/content/downloads/contentAreaDownloadsView.xhtml":
    "chrome://browser/skin/downloads/downloads.svg",
  "chrome://browser/content/places/places.xhtml":
    "chrome://browser/skin/library.svg",
};

export const FALLBACK_ICON = "chrome://global/skin/icons/defaultFavicon.svg";

export function fetchIconURL(url: string): Promise<string> {
  return new Promise((resolve) => {
    const uri = NetUtilWrapper.newURI(url);
    if (uri.specIgnoringRef in PREDEFINED_ICONS) {
      resolve(PREDEFINED_ICONS[uri.specIgnoringRef]);
      // Pyrefox: the theme fell through here and still looked the page up,
      // which could send its host to Google's favicon service.
      return;
    }

    FaviconsWrapper.setDefaultIconURIPreferredSize(32);
    FaviconsWrapper.getFaviconURLForPage(uri, async (faviconURI) => {
      let provider = "browser";
      let faviconURL = faviconURI?.spec;
      try {
        if (!faviconURL) {
          provider = "google";
          faviconURL = `https://www.google.com/s2/favicons?domain=${uri.host}&sz=32`;
          const response = await fetch(faviconURL);
          if (response.status !== 200) {
            throw Error(`Got ${response.status} from ${provider}`);
          }
        }
      } catch (error) {
        debugLog(
          `Failed to fetch icon ${faviconURL} from provider ${provider}:`,
          error,
        );
        provider = "fallback";
        faviconURL = FALLBACK_ICON;
      }
      debugLog(`Got favicon for ${url} from ${provider}`);
      resolve(faviconURL);
    });
  });
}

export async function isIconAvailable(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { credentials: "include" });
    return response.status === 200;
  } catch {
    return false;
  }
}

export async function useAvailableIcon(url: string, urlAlt: string): Promise<string> {
  return (await isIconAvailable(url)) ? url : urlAlt;
}
