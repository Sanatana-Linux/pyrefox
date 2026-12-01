import { XULElement } from "../xul/base/xul_element";

export const isPopupWindow = (): boolean => {
  const mainWindow = new XULElement({
    element: document.getElementById("main-window"),
  });
  return (
    !window.toolbar.visible ||
    mainWindow.hasAttribute("popup-window") ||
    (mainWindow.hasAttribute("chromehidden") &&
      mainWindow.getAttribute("chromehidden")!.includes("extrachrome"))
  );
};
