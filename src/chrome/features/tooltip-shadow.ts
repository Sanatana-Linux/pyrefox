// Port of the theme's JS/tooltipShadowSupport.uc.js (aminomancer). Wraps the
// back/forward button tooltips' children in a vbox so CSS can give them box
// shadows and borders. Native-anonymous tooltips are styled in userChrome.ag.css.
import type { Feature } from "../feature";

type XULDocument = Document & { createXULElement(tag: string): Element };

const TOOLTIPS = ["back-button-tooltip", "forward-button-tooltip"];

export const tooltipShadow: Feature = {
  name: "tooltipShadow",
  init(win) {
    const doc = win.document as XULDocument;
    for (const id of TOOLTIPS) {
      const tip = doc.getElementById(id);
      if (!tip || tip.hasAttribute("shadow-support")) continue;
      const box = doc.createXULElement("vbox");
      box.id = `${id}-box`;
      box.setAttribute("class", "uc-tooltip-box");
      box.setAttribute("flex", "1");
      for (const child of [...tip.children]) box.appendChild(child);
      tip.appendChild(box);
      tip.setAttribute("shadow-support", "true");
    }
    doc.documentElement.setAttribute("tooltip-shadow-support", "true");
  },
};
