export function isLeftMouseButton(event: MouseEvent): boolean {
  return event.button === 0;
}

export function isMiddleMouseButton(event: MouseEvent): boolean {
  return event.button === 1;
}

export function isRightMouseButton(event: MouseEvent): boolean {
  return event.button === 2;
}

/**
 * Bind a callback to a left-click on `target`, ignoring other buttons.
 * Replaces the repeated `addEventListener("click", (e) => { if (isLeftMouseButton(e)) … })`
 * pattern.
 */
export function onLeftClick(
  target: { addEventListener(type: string, listener: (event: Event) => void): void },
  callback: (event: MouseEvent) => void,
  {
    preventDefault = false,
    stopPropagation = false,
  }: { preventDefault?: boolean; stopPropagation?: boolean } = {},
): void {
  target.addEventListener("click", (event) => {
    if (preventDefault) {
      event.preventDefault();
    }
    if (stopPropagation) {
      event.stopPropagation();
    }
    if (isLeftMouseButton(event as MouseEvent)) {
      callback(event as MouseEvent);
    }
  });
}
