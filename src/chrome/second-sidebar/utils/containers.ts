import { ContextualIdentityServiceWrapper, ScriptSecurityManagerWrapper } from "../wrappers/services";
import { MenuList } from "../xul/base/menulist";
const CONTAINER_CLASS = "sb2-container";

export function getContainerColor(userContextId: number | string): string {
  const identity =
    ContextualIdentityServiceWrapper.getPublicIdentityFromId(userContextId);
  return identity ? identity.color : "transparent";
}

export function applyContainerColor(userContextId: number | string, element: HTMLElement): void {
  if (
    String(userContextId) ===
    String(ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID)
  ) {
    element.classList.remove(CONTAINER_CLASS);
  } else {
    element.classList.add(CONTAINER_CLASS);
  }
  element.style.setProperty(
    "--sb2-container-color-part",
    getContainerColor(userContextId),
  );
}

export function fillContainerMenuList(containerMenuList: MenuList): void {
  containerMenuList.removeAllItems();
  // The theme passes the numeric id; XUL stores it as a string attribute either way.
  containerMenuList.appendItem(
    "No Container",
    ScriptSecurityManagerWrapper.DEFAULT_USER_CONTEXT_ID as unknown as string,
  );

  const userContextIds =
    ContextualIdentityServiceWrapper.getPublicUserContextIds();
  for (const userContextId of userContextIds) {
    const label =
      ContextualIdentityServiceWrapper.getUserContextLabel(userContextId);
    containerMenuList.appendItem(label, userContextId as unknown as string);

    const lastMenuItem = containerMenuList.getLastMenuItemXUL() as HTMLElement;
    applyContainerColor(userContextId, lastMenuItem);
  }

  containerMenuList.addEventListener("command", () => {
    const userContextId = containerMenuList.getValue();
    applyContainerColor(userContextId, containerMenuList.getXUL());
  });
}

export function changeContainerBorder(containerBorder: string): void {
  let shadowParts: string[] = Array(4).fill("0px");
  let paddingParts: string[] = Array(4).fill("var(--toolbarbutton-inner-padding)");

  if (containerBorder === "left") {
    shadowParts[0] = "1px";
    paddingParts[1] = "0";
  } else if (containerBorder === "right") {
    shadowParts[0] = "-1px";
    paddingParts[3] = "0";
  } else if (containerBorder === "top") {
    shadowParts[1] = "1px";
    paddingParts[2] = "0";
  } else if (containerBorder === "bottom") {
    shadowParts[1] = "-1px";
    paddingParts[0] = "0";
  } else if (containerBorder === "around") {
    shadowParts[3] = "1px";
  }

  document.documentElement.style.setProperty(
    "--sb2-container-borders-part",
    shadowParts.join(" "),
  );
  document.documentElement.style.setProperty(
    "--sb2-container-padding",
    paddingParts.join(" "),
  );
}
