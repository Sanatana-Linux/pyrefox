export type AttrValue = string | number | boolean;

export interface XULElementParams {
  tag?: string | null;
  id?: string | null;
  classList?: string[];
  isXUL?: boolean;
  element?: HTMLElement | null;
}

type XULDocument = Document & { createXULElement(tag: string): HTMLElement };

export class XULElement {
  /**@type {HTMLElement} */
  element: HTMLElement;

  /**
   *
   * @param {object} params
   * @param {string?} params.tag
   * @param {string?} params.id
   * @param {Array<string>} params.classList
   * @param {boolean} params.isXUL
   * @param {HTMLElement?} params.element
   */
  constructor({
    tag = null,
    id = null,
    classList = [],
    isXUL = true,
    element = null,
  }: XULElementParams = {}) {
    if (element !== null) {
      this.element = element;
    } else {
      // Vaporfox: the theme passed a null tag through, which created an
      // element literally named "null".
      if (!tag) {
        throw new Error("[vaporfox] XULElement needs a tag or an element");
      }
      this.element = isXUL
        ? (document as XULDocument).createXULElement(tag)
        : document.createElement(tag);
    }
    if (id !== null) {
      this.element.id = id;
    }
    if (classList.length > 0) {
      this.element.classList.add(...classList);
    }
  }

  get id(): string {
    return this.element.id;
  }

  addClass(className: string): this {
    this.element.classList.add(className);
    return this;
  }

  hasClass(className: string): boolean {
    return this.element.classList.contains(className);
  }

  getXUL(): HTMLElement {
    return this.element;
  }

  show(): this {
    return this.removeAttribute("hidden");
  }

  hide(): this {
    return this.setAttribute("hidden", true);
  }

  toggleHidden(force?: boolean): this {
    return this.toggleAttribute("hidden", force);
  }

  hidden(): boolean {
    return this.getAttributeBool("hidden");
  }

  /**
   *
   * @param {string} selector
   * @returns {XULElement?}
   */
  querySelector(selector: string): XULElement | null {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (element) {
      return new XULElement({ element });
    }
    return null;
  }

  /**
   *
   * @param {string} selector
   * @returns {XULElement[]}
   */
  querySelectorAll(selector: string): XULElement[] {
    const elements = this.element.querySelectorAll<HTMLElement>(selector);
    let xulElements: XULElement[] = [];
    for (const element of elements) {
      xulElements.push(new XULElement({ element }));
    }
    return xulElements;
  }

  appendChild(child: XULElement): this {
    this.element.appendChild(child.getXUL());
    return this;
  }

  prependChild(child: XULElement): this {
    this.element.insertBefore(child.getXUL(), this.element.firstChild);
    return this;
  }

  appendChildren(...children: XULElement[]): this {
    children.forEach((child) => this.appendChild(child));
    return this;
  }

  insertBefore(node: XULElement, child: XULElement): this {
    this.element.insertBefore(node.getXUL(), child.getXUL());
    return this;
  }

  insertAfter(node: XULElement, child: XULElement): this {
    this.element.insertBefore(node.getXUL(), child.getXUL().nextSibling);
    return this;
  }

  setAttribute(name: string, value: AttrValue): this {
    // The DOM stringifies non-string values, as the theme relies on.
    this.element.setAttribute(name, value as string);
    return this;
  }

  setAttributes(attributes: Record<string, AttrValue> = {}): this {
    for (const [key, value] of Object.entries(attributes)) {
      this.setAttribute(key, value);
    }
    return this;
  }

  hasAttribute(name: string): boolean {
    return this.element.hasAttribute(name);
  }

  getAttribute(name: string): string | null {
    return this.element.getAttribute(name);
  }

  getAttributeBool(name: string): boolean {
    const value = this.element.getAttribute(name);
    return value === "true" || value === "";
  }

  removeAttribute(name: string): this {
    this.element.removeAttribute(name);
    return this;
  }

  removeAttributes(names: string[]): this {
    names.forEach((name) => this.removeAttribute(name));
    return this;
  }

  toggleAttribute(name: string, force?: boolean): this {
    this.element.toggleAttribute(name, force);
    return this;
  }

  getBoundingClientRect(): DOMRect {
    return this.element.getBoundingClientRect();
  }

  focus(): this {
    this.element.focus();
    return this;
  }

  setContext(context: string): this {
    return this.setAttribute("context", context);
  }

  getProperty(property: string): string {
    return this.element.style.getPropertyValue(property);
  }

  setProperty(property: string, value: string | null): this {
    this.element.style.setProperty(property, value);
    return this;
  }

  removeProperty(property: string): this {
    this.element.style.removeProperty(property);
    return this;
  }

  setInnerText(text: string): this {
    this.element.innerText = text;
    return this;
  }

  setInnerHtml(html: string): this {
    this.element.innerHTML = html;
    return this;
  }

  addEventListener<E extends Event = Event>(event: string, callback: (event: E) => void): this {
    this.element.addEventListener(event, callback as EventListener);
    return this;
  }

  removeEventListener<E extends Event = Event>(event: string, callback: (event: E) => void): this {
    this.element.removeEventListener(event, callback as EventListener);
    return this;
  }

  dispatchEvent(event: Event): this {
    this.element.dispatchEvent(event);
    return this;
  }

  contains(element: XULElement): boolean {
    return this.element.contains(element.getXUL());
  }

  containsHTML(element: Node | null): boolean {
    return this.element.contains(element);
  }

  setPointerCapture(pointerId: number): this {
    this.element.setPointerCapture(pointerId);
    return this;
  }

  releasePointerCapture(pointerId: number): this {
    this.element.releasePointerCapture(pointerId);
    return this;
  }

  get ownerDocument(): Document {
    return this.element.ownerDocument;
  }

  get tagName(): string {
    return this.element.tagName;
  }

  /**
   *
   * @returns {XULElement?}
   */
  get parentElement(): XULElement | null {
    return this.element.parentElement
      ? new XULElement({ element: this.element.parentElement })
      : null;
  }

  // screenX/screenY exist on XUL elements only.
  get screenX(): number {
    return (this.element as HTMLElement & { screenX: number }).screenX;
  }

  get screenY(): number {
    return (this.element as HTMLElement & { screenY: number }).screenY;
  }

  remove(): this {
    this.element.remove();
    return this;
  }

  // ---- generic setters (absorbed from the former per-element wrapper classes) ----

  setText(text: string): this {
    this.element.textContent = text;
    return this;
  }

  getText(): string | null {
    return this.element.textContent;
  }

  setSrc(src: string): this {
    (this.element as HTMLElement & { src: string }).src = src;
    return this;
  }

  setLabel(label: string): this {
    return this.setAttribute("label", label);
  }

  setType(type: string): this {
    return this.setAttribute("type", type);
  }

  setMode(value: string): this {
    return this.setAttribute("mode", value);
  }

  setResizeBefore(value: AttrValue): this {
    return this.setAttribute("resizebefore", value);
  }

  setResizeAfter(value: AttrValue): this {
    return this.setAttribute("resizeafter", value);
  }

  setFontSize(value: string | null): this {
    return this.setProperty("font-size", value);
  }

  // `pressed` is a moz-button / moz-toggle property.
  getPressed(): boolean {
    return (this.element as HTMLElement & { pressed: boolean }).pressed;
  }

  setPressed(value: boolean): this {
    (this.element as HTMLElement & { pressed: boolean }).pressed = value;
    return this;
  }

  /**
   * @param {boolean} value
   * @returns {XULElement}
   */
  setDisabled(value: boolean): this {
    if (value) {
      this.setAttribute("disabled", true);
    } else {
      this.removeAttribute("disabled");
    }
    return this;
  }

  isPanelOpen(): boolean {
    return this.getAttributeBool("panelopen");
  }
}
