/* Pyrefox PDF tools. Port of the theme's JS/pdfTools.uc.js: adds a toolbar
 * button to the pdf.js viewer that downloads any page as a PNG.
 * Loaded by viewer.html (patches/0007), so no userChrome.js loader is involved.
 * Styles: pyrefox-pdf-tools.css. */
(function () {
  "use strict";

  const RENDER_SCALE = 1.5;
  const LABEL = "Download pages as images";
  let built = false;

  function buildUI(app) {
    const pdfDocument = app.pdfDocument;
    const anchor = document.getElementById("downloadButton");
    const container = document.getElementById("mainContainer");
    if (built || !pdfDocument || !anchor || !container) {
      return;
    }
    built = true;

    const button = document.createElement("button");
    button.id = "pyrefoxPagesButton";
    button.className = "toolbarButton";
    button.type = "button";
    button.title = LABEL;
    button.setAttribute("tabindex", "0");
    button.setAttribute("aria-haspopup", "true");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "pyrefoxPagesPanel");
    const label = document.createElement("span");
    label.textContent = LABEL;
    button.append(label);
    anchor.after(button);

    const panel = document.createElement("div");
    panel.id = "pyrefoxPagesPanel";
    panel.setAttribute("role", "region");
    panel.hidden = true;

    const title = document.createElement("div");
    title.className = "pyrefoxPagesTitle";
    title.textContent = "Download page as image";
    panel.append(title);

    for (let i = 1; i <= pdfDocument.numPages; i++) {
      const item = document.createElement("button");
      item.className = "pyrefoxPagesItem";
      item.type = "button";
      item.textContent = `Page ${i}`;
      item.addEventListener("click", () => {
        downloadPage(pdfDocument, i).catch(e => console.error(e));
      });
      panel.append(item);
    }
    container.append(panel);

    function setOpen(open) {
      if (open) {
        const rect = button.getBoundingClientRect();
        panel.style.top = `${Math.round(rect.bottom + 4)}px`;
        panel.style.right = `${Math.round(window.innerWidth - rect.right)}px`;
      }
      panel.hidden = !open;
      button.classList.toggle("toggled", open);
      button.setAttribute("aria-expanded", String(open));
    }

    button.addEventListener("click", () => setOpen(panel.hidden));
    window.addEventListener("keydown", e => {
      if (e.key === "Escape" && !panel.hidden) {
        setOpen(false);
      }
    });
    document.addEventListener("click", e => {
      if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) {
        setOpen(false);
      }
    });
  }

  async function downloadPage(pdfDocument, pageNumber) {
    const page = await pdfDocument.getPage(pageNumber);
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport })
      .promise;

    await new Promise(resolve => {
      canvas.toBlob(blob => {
        if (!blob) {
          resolve();
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `page-${pageNumber}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        resolve();
      }, "image/png");
    });
  }

  let retries = 0;
  function whenReady() {
    const app = window.PDFViewerApplication;
    if (app?.initializedPromise) {
      app.initializedPromise
        .then(() => {
          if (app.pdfDocument) {
            buildUI(app);
          }
          app.eventBus.on("documentloaded", () => buildUI(app));
        })
        .catch(e => console.error("pyrefox-pdf-tools: init failed", e));
    } else if (++retries < 200) {
      setTimeout(whenReady, 50);
    }
  }
  whenReady();
})();
