import { Browser } from "./browser";
import { XULElement, type XULElementParams } from "./xul_element";

// XUL <tab> as built by tabbrowser.
interface TabElement extends HTMLElement {
  linkedBrowser: HTMLElement;
  selected?: boolean;
  soundPlaying: boolean;
  muted: boolean;
  image: string;
  toggleMuteAudio(): void;
}

export class Tab extends XULElement {
  constructor({
    id = null,
    classList = [],
    element,
  }: Pick<XULElementParams, "id" | "classList" | "element"> = {}) {
    super({ tag: "tab", id, classList, element });
  }

  get linkedBrowser(): Browser {
    return new Browser({ element: (this.element as TabElement).linkedBrowser });
  }

  get selected(): boolean {
    return (this.element as TabElement).selected ?? false;
  }

  get soundPlaying(): boolean {
    return (this.element as TabElement).soundPlaying;
  }

  get muted(): boolean {
    return (this.element as TabElement).muted;
  }

  get image(): string {
    return (this.element as TabElement).image;
  }

  toggleMuteAudio(): this {
    (this.element as TabElement).toggleMuteAudio();
    return this;
  }
}
