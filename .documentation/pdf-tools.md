# PDF tools

Adds a button to the built-in PDF viewer's toolbar, after Download, that saves any page as a PNG.

![PDF viewer with the PDF tools button](screenshots/10-pdf-viewer.png)

**Source:** `src/toolkit/components/pdfjs/content/web/pyrefox-pdf-tools.{js,css}`, a port of the theme's `pdfTools.uc.js`.

## How it is loaded

`patches/0007` links both files from the viewer's `viewer.html`, and they are packaged in `pdfjs.jar`. The viewer's content security policy allows only `resource:` and `chrome:` sources, so both are packaged files and nothing is inline.

The button reuses the viewer's `.toolbarButton` markup with the thumbnail icon. It waits for the `documentloaded` event; the theme's version could run before a document was open.

No prefs.
