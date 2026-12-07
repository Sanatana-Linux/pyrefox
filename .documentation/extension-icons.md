# Extension icons

Tabs showing an extension's own page (`moz-extension://`) get the sharpest icon found anywhere in that extension's package (`.xpi` or folder), instead of the small icon from its manifest.

**Source:** `src/chrome/features/extension-icons.ts`, a port of `extensionIcons.uc.js` from [veracruze/grandiose](https://github.com/veracruze/grandiose).

## Why it is browser code

A WebExtension can't do this itself: content scripts never run on `moz-extension://` pages and there is no API to set a tab's icon. Privileged browser code can.

## Firefox internals used

`WebExtensionPolicy.getByHostname(host).extension.rootURI`, `nsIZipReader` and `gBrowser.setIcon`. Each is checked first. If one is missing, the feature logs one warning and leaves extension tabs alone.

No prefs. It is the companion to the [Favicon Upgrader](favicon-upgrader.md), which handles web sites.
