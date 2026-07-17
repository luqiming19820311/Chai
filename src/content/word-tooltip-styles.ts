export const WORD_TOOLTIP_STYLES = `
/* 全局单词浮窗 — position:fixed 挂在 body，避免被网页容器裁剪 */
.enlearn-tooltip {
  position: fixed;
  display: none;
  box-sizing: border-box;
  max-width: calc(100vw - 8px);
  padding: 7px 10px;
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 10px;
  background: #1a1a2e;
  color: #e2e8f0;
  font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  white-space: nowrap;
  z-index: 2147483647;
  pointer-events: auto;
  box-shadow: 0 4px 16px rgba(0,0,0,0.25);
}

.enlearn-tooltip-main,
.enlearn-tooltip-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.enlearn-tooltip-expanded {
  width: min(720px, calc(100vw - 16px));
  padding: 11px 14px 12px;
  white-space: normal;
}

.enlearn-tooltip-expanded .enlearn-tooltip-main {
  flex-wrap: wrap;
}

.enlearn-tooltip-name {
  color: #60a5fa;
  font-weight: 650;
  white-space: nowrap;
}

.enlearn-tooltip-phonetic {
  color: rgba(255,255,255,0.42);
  font-size: 12px;
  white-space: nowrap;
}

.enlearn-tooltip-def {
  display: inline;
}

.enlearn-tooltip-audio {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  opacity: 0.65;
  transition: opacity 0.15s;
  flex-shrink: 0;
}

.enlearn-tooltip-audio:hover,
.enlearn-tooltip-audio:focus-visible { opacity: 1; }
.enlearn-tooltip-audio img { display: block; width: 16px; height: 16px; }

.enlearn-tooltip-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 1.5px solid rgba(255,255,255,0.12);
  border-radius: 50%;
  flex-shrink: 0;
}

.enlearn-tooltip-status img { display: block; width: 14px; height: 14px; opacity: 0.55; }

.enlearn-tooltip-analyze {
  padding: 1px 0;
  border: 0;
  background: transparent;
  color: rgba(255,255,255,0.42);
  font: 600 12px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  cursor: pointer;
  white-space: nowrap;
}

.enlearn-tooltip-analyze:hover,
.enlearn-tooltip-analyze:focus-visible { color: #f87171; }

.enlearn-tooltip-explanation {
  margin-top: 12px;
  padding: 3px 8px 3px 14px;
  border-left: 3px solid #fb5c69;
  color: rgba(241,245,249,0.9);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.enlearn-tooltip-loading,
.enlearn-tooltip-fallback { color: rgba(226,232,240,0.68); }

.enlearn-tooltip-loading::after {
  content: "";
  display: inline-block;
  width: 1em;
  height: 1em;
  margin-left: 6px;
  border: 2px solid rgba(255,255,255,0.18);
  border-top-color: #60a5fa;
  border-radius: 50%;
  vertical-align: -2px;
  animation: enlearn-tooltip-spin 0.8s linear infinite;
}

.enlearn-tooltip-actions {
  margin-top: 11px;
}

.enlearn-tooltip-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 22px;
  padding: 1px 9px;
  border: 1px solid rgba(255,255,255,0.14);
  border-radius: 12px;
  background: transparent;
  color: rgba(255,255,255,0.55);
  font: 500 11px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s, background 0.15s;
  flex-shrink: 0;
}

.enlearn-pill-add:hover,
.enlearn-pill-add:focus-visible,
.enlearn-pill-active-add {
  color: #60a5fa;
  border-color: rgba(96,165,250,0.5);
  background: rgba(96,165,250,0.14);
}

.enlearn-pill-active-add { cursor: default; }
.enlearn-pill-know:hover,
.enlearn-pill-know:focus-visible {
  color: #4ade80;
  border-color: rgba(74,222,128,0.5);
  background: rgba(74,222,128,0.13);
}

@keyframes enlearn-tooltip-spin { to { transform: rotate(360deg); } }

@media (prefers-color-scheme: dark) {
  .enlearn-tooltip {
    background: #0f0f1a;
    color: #e2e8f0;
    box-shadow: 0 4px 20px rgba(0,0,0,0.4);
  }
}
`;
