// Config and CSS for quick-tabs.ts, copied from the theme's JS/quick_tabs.uc.js.

export type QTPosition = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

export const CONFIG = {
  maxContainers: 5,
  defaultWidth: 640,
  defaultHeight: 800,
  minWidth: 480,
  minHeight: 640,
  animEnabled: true,
  position: "bottom-right" as QTPosition,
  linkAccessKey: "T",
  tabAccessKey: "Q",
  // Ctrl+Shift+9 moves the current tab into a Quick Tab; F4 closes the focused one.
  openKey: "9",
  openModifiers: "accel shift",
  closeKey: "VK_F4",
  closeModifiers: "",
};

const T = {
  bg: "#0c0c0c55",
  border: "#4c4c4c",
  headerBg: "#2a2a2a",
  headerFg: "#e0e0e0",
  btnBg: "rgba(255,255,255,0.1)",
  btnHover: "rgba(255,255,255,0.2)",
  taskbarBg: "#1a1a1a",
  taskbarBorder: "#333",
  taskbarFg: "#e0e0e0",
};

export const TASKBAR_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="16" height="16">' +
  '<rect x="10" y="10" width="80" height="80" rx="10" fill="none" stroke="currentColor" stroke-width="3"/>' +
  '<line x1="10" y1="30" x2="90" y2="30" stroke="currentColor" stroke-width="3"/>' +
  '<circle cx="81" cy="20" r="4" fill="none" stroke="currentColor" stroke-width="3"/>' +
  '<path d="M35 70 L65 40 M50 40 L65 40 L65 55" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
  '<span style="font-size:12px;font-weight:600">Quick Tabs</span>';

export function quickTabsCSS(): string {
  const anim = CONFIG.animEnabled ? "transition:all 0.3s cubic-bezier(0.175,0.885,0.32,1.275)" : "";
  return `
.quicktab-container {
  position:fixed; z-index:10000; display:flex; flex-direction:column; overflow:hidden;
  min-width:${CONFIG.minWidth}px; min-height:${CONFIG.minHeight}px;
  max-width:80vw; max-height:80vh;
  background:${T.bg}; border:1px solid ${T.border}; border-radius:8px;
  box-shadow:0 4px 12px rgba(0,0,0,0.4);
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  opacity:0; transform:scale(0.8); ${anim};
}
.quicktab-container.visible { opacity:1; transform:scale(1); }
.quicktab-container.minimized { display:none !important; }
.quicktab-header {
  display:flex; align-items:center; justify-content:space-between; gap:4px;
  padding:6px 10px; background:${T.headerBg}; border-bottom:1px solid ${T.border};
  color:${T.headerFg}; cursor:grab; user-select:none; border-radius:8px 8px 0 0; min-height:36px;
}
.quicktab-header:active { cursor:grabbing; }
.quicktab-title-section { display:flex; align-items:center; gap:6px; flex:1; min-width:0; }
.quicktab-favicon { width:16px; height:16px; flex-shrink:0; }
.quicktab-title {
  flex:1; font-size:13px; font-weight:500; overflow:hidden; white-space:nowrap;
  text-overflow:ellipsis; min-width:0; cursor:text;
}
.quicktab-title-editor {
  flex:1; font-size:13px; font-weight:500;
  border:1px solid ${T.border}; background:${T.bg}; color:${T.headerFg};
  padding:2px 4px; border-radius:3px; min-width:0;
}
.quicktab-button-group { display:flex; align-items:center; gap:2px; flex-shrink:0; }
.quicktab-button {
  width:26px; height:26px; border:none; border-radius:4px;
  background:${T.btnBg}; color:${T.headerFg}; cursor:pointer;
  display:flex; align-items:center; justify-content:center; flex-shrink:0; padding:0;
}
.quicktab-button img { filter:invert(1); opacity:0.8; }
.quicktab-button:hover { background:${T.btnHover}; }
.quicktab-button:hover img { opacity:1; }
.quicktab-button:disabled { opacity:0.5; cursor:not-allowed; }
.quicktab-button:disabled:hover { background:${T.btnBg}; }
.quicktab-content { flex:1; width:100%; border:none; background:white; overflow:hidden; }
.quicktab-resize-handle {
  position:absolute; bottom:0; right:0; width:12px; height:12px;
  background:linear-gradient(-45deg,transparent 0%,transparent 30%,${T.border} 30%,${T.border} 100%);
  cursor:se-resize; z-index:10;
}
#quicktabs-taskbar {
  position:fixed; bottom:10px; right:10px; z-index:10001;
  background:${T.taskbarBg}; border:1px solid ${T.taskbarBorder}; border-radius:6px;
  box-shadow:0 2px 8px rgba(0,0,0,0.3); min-width:110px; max-width:300px;
  overflow:hidden; ${anim};
}
#quicktabs-taskbar.collapsed { height:40px; width:auto; min-width:110px; }
#quicktabs-taskbar.expanded { min-width:220px; max-height:300px; }
.quicktabs-taskbar-toggle {
  height:40px; width:100%; padding:0 12px;
  border:none; background:none; color:${T.taskbarFg}; cursor:pointer;
  display:flex; align-items:center; gap:6px; font-size:14px; flex-shrink:0;
}
.quicktabs-taskbar-toggle:hover { background:${T.btnHover}; }
.quicktabs-taskbar-items { display:none; flex-direction:column; gap:2px; padding:4px 8px 8px; max-height:200px; overflow-y:auto; }
#quicktabs-taskbar.expanded .quicktabs-taskbar-items { display:flex; }
.quicktabs-taskbar-item {
  display:flex; align-items:center; gap:8px; padding:6px 8px; border-radius:4px; cursor:pointer;
  color:${T.taskbarFg}; min-width:180px; max-width:250px;
}
.quicktabs-taskbar-item:hover { background:${T.btnHover}; }
.quicktabs-taskbar-item.minimized { opacity:0.6; }
.quicktabs-taskbar-item .favicon { width:16px; height:16px; flex-shrink:0; }
.quicktabs-taskbar-item .title { flex:1; font-size:12px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.quicktabs-taskbar-item .close-btn {
  width:20px; height:20px; border:none; background:none; cursor:pointer; opacity:0.6;
  display:flex; align-items:center; justify-content:center; flex-shrink:0; padding:2px;
}
.quicktabs-taskbar-item .close-btn:hover { opacity:1; background:${T.btnHover}; border-radius:2px; }
.quicktabs-taskbar-item .close-btn img { filter:invert(1); opacity:0.7; }
.quicktabs-taskbar-item .close-btn:hover img { opacity:1; }
#quicktabs-taskbar.drag-over { background:${T.btnHover} !important; border-color:${T.headerFg} !important; }
.quicktab-notice {
  position:fixed; top:20px; right:20px; z-index:99999;
  background:#2ecc71; color:white; padding:10px 18px; border-radius:6px;
  font-size:13px; font-weight:500; box-shadow:0 2px 8px rgba(0,0,0,0.3);
  pointer-events:none;
}
`;
}
