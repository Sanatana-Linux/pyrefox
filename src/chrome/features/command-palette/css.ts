// Palette styling. Adapted from aph-browser/aph's branding/command-palette.css
// (MPL-2.0); see README.md.
//
// Injected per window as a plain <style> rather than an agent sheet: the
// overlay only exists in windows where the feature started, and an app-wide
// sheet would outlive them.
//
// Changes from the original: the --aph-* token set is gone. Pyrefox already
// ships Nova tokens on the chrome root, so every colour here resolves through
// Firefox's own in-content variables with a literal fallback, and the palette
// follows the active theme without a second token layer.
export const PALETTE_CSS = `
#pyrefox-palette-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 12vh;
  background: rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(3px);
}
#pyrefox-palette-overlay[hidden] {
  display: none;
}
#pyrefox-palette {
  display: flex;
  flex-direction: column;
  width: min(42rem, 92vw);
  max-height: 68vh;
  overflow: hidden;
  border: 1px solid var(--in-content-box-border-color, rgba(255, 255, 255, 0.14));
  border-radius: 12px;
  background: var(--in-content-box-background, #1c1b22);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
  color: var(--in-content-text-color, #fbfbfe);
  font: message-box;
}
@media (prefers-reduced-motion: no-preference) {
  #pyrefox-palette {
    animation: pyrefox-palette-pop 120ms ease-out;
  }
  @keyframes pyrefox-palette-pop {
    from {
      opacity: 0;
      transform: translateY(-6px) scale(0.985);
    }
  }
}
#pyrefox-palette-input {
  flex: 0 0 auto;
  padding: 14px 16px;
  border: none;
  border-bottom: 1px solid var(--in-content-box-border-color, rgba(255, 255, 255, 0.1));
  background: transparent;
  color: inherit;
  font-size: 1.05rem;
}
#pyrefox-palette-input:focus {
  outline: none;
}
#pyrefox-palette-chips {
  display: flex;
  gap: 6px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--in-content-box-border-color, rgba(255, 255, 255, 0.08));
}
#pyrefox-palette-chips[hidden] {
  display: none;
}
.pyrefox-palette-chip {
  padding: 3px 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--in-content-button-background, rgba(255, 255, 255, 0.07));
  color: inherit;
  font-size: 0.78rem;
  opacity: 0.75;
}
.pyrefox-palette-chip.active {
  border-color: var(--in-content-accent-color, #0df);
  opacity: 1;
}
#pyrefox-palette-list {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 6px;
}
.pyrefox-palette-section {
  padding: 8px 10px 4px;
  font-size: 0.7rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.5;
}
.pyrefox-palette-item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 7px 10px;
  border-radius: 8px;
  cursor: default;
}
.pyrefox-palette-item.selected {
  background: var(--in-content-item-hover, rgba(255, 255, 255, 0.1));
}
.pyrefox-palette-icon,
.pyrefox-palette-icon-img {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  text-align: center;
  font-size: 0.8rem;
  line-height: 18px;
  opacity: 0.8;
}
.pyrefox-palette-icon[hidden],
.pyrefox-palette-icon-img[hidden] {
  display: none;
}
.pyrefox-palette-avatar {
  border-radius: 4px;
  font-weight: 600;
  opacity: 1;
}
.pyrefox-palette-body {
  display: grid;
  grid-template-columns: 1fr auto;
  flex: 1 1 auto;
  min-width: 0;
}
.pyrefox-palette-title,
.pyrefox-palette-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pyrefox-palette-sub {
  grid-column: 1 / -1;
  font-size: 0.78rem;
  opacity: 0.6;
}
.pyrefox-palette-sub[hidden],
.pyrefox-palette-hint[hidden],
.pyrefox-palette-key[hidden] {
  display: none;
}
.pyrefox-palette-hint {
  padding-inline-start: 10px;
  font-size: 0.72rem;
  opacity: 0.55;
}
.pyrefox-palette-ws-badge {
  opacity: 0.8;
}
.pyrefox-palette-mark {
  color: var(--in-content-accent-color, #0df);
  font-weight: 600;
}
.pyrefox-palette-key {
  flex: 0 0 auto;
  font-size: 0.68rem;
  opacity: 0.35;
}
.pyrefox-palette-empty {
  padding: 22px 12px;
  text-align: center;
  font-size: 0.85rem;
  opacity: 0.6;
}
#pyrefox-palette-footer {
  flex: 0 0 auto;
  padding: 7px 12px;
  border-top: 1px solid var(--in-content-box-border-color, rgba(255, 255, 255, 0.08));
  font-size: 0.72rem;
  opacity: 0.55;
}
`;
