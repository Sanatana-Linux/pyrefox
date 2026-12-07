# Favicon Upgrader

Replaces a site's small tab icon with the best one it offers (apple-touch icon, web manifest icons, `/favicon.ico` and so on), rendered to a sharp PNG of at most 64px. The icon is also written into Places, so bookmarks, history and the address-bar dropdown show it too.

**Source:** `src/chrome/features/favicon-upgrader.ts`, a port of `FaviconUpgrader.uc.js` from [veracruze/grandiose](https://github.com/veracruze/grandiose), itself a port of the Favicon Upgrader extension 0.7.2. It runs with chrome privileges, so there are no CORS limits.

## When it fetches

Lookups happen only for pages you visit and when you click **Refresh this site**. There is no background sweep of bookmarks and no bulk fetching at startup. The original swept every bookmarked site, which can get you rate-limited or blocked by large sites, so Pyrefox removed it.

## Changing a site's icon

Tab context menu, **Change favicon…** opens the Favicon Upgrader panel. From there you can:

- pick one of the icons the site offers
- paste an image or an image address (Ctrl+V in the input box)
- turn the upgraded icon off for that site
- refresh the site's icon
- set the Places scope

## Places scope

| Pref | Default | Values |
|---|---|---|
| `pyrefox.faviconUpgrader.placesScope` | `"sites"` | `"sites"`: only sites you approved or overrode. `"all"`: every upgraded site. `"off"`: never write to Places |

The pref used to be `extensions.uc.faviconUpgrader.placesScope`.

## Files in the profile

| File | Contents |
|---|---|
| `favicon-upgrader-cache.json` | Icons found per site |
| `favicon-upgrader-overrides.json` | Your per-site choices (picked, uploaded, off) |

The file names are unchanged from the original, so existing state carries over.
