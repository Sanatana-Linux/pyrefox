import { Image } from "./base/elements";

export class WebPanelSoundIcon extends Image {
  constructor() {
    super({ classList: ["sb2-sound-icon"] });
  }

  setSoundPlaying(value: boolean) {
    return this.toggleAttribute("soundplaying", value);
  }

  setMuted(value: boolean) {
    return this.toggleAttribute("muted", value);
  }
}
