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

.enlearn-tooltip-analyze,
.enlearn-tooltip-sentence-analyze {
  padding: 1px 0;
  border: 0;
  background: transparent;
  color: rgba(255,255,255,0.42);
  font: 600 12px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  cursor: pointer;
  white-space: nowrap;
}

.enlearn-tooltip-analyze:hover,
.enlearn-tooltip-analyze:focus-visible,
.enlearn-tooltip-sentence-analyze:hover,
.enlearn-tooltip-sentence-analyze:focus-visible { color: #f87171; }

.enlearn-tooltip-sentence-analyze {
  padding: 1px 7px;
  border: 1px solid rgba(248,113,113,0.22);
  border-radius: 9px;
}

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

.enlearn-sentence-structure-panel {
  margin-top: 12px;
  color: rgba(241,245,249,0.9);
  white-space: normal;
}

.enlearn-sentence-original {
  padding: 9px 11px;
  border-radius: 8px;
  background: rgba(255,255,255,0.045);
  color: rgba(241,245,249,0.78);
  font-size: 13px;
  line-height: 1.55;
}

.enlearn-sentence-loading,
.enlearn-sentence-fallback {
  margin-top: 12px;
  padding: 5px 8px 5px 14px;
  border-left: 3px solid #fb5c69;
  color: rgba(226,232,240,0.7);
  line-height: 1.6;
}

.enlearn-sentence-loading::after {
  content: "";
  display: inline-block;
  width: 1em;
  height: 1em;
  margin-left: 7px;
  border: 2px solid rgba(255,255,255,0.18);
  border-top-color: #60a5fa;
  border-radius: 50%;
  vertical-align: -2px;
  animation: enlearn-tooltip-spin 0.8s linear infinite;
}

.enlearn-sentence-section { margin-top: 13px; }
.enlearn-sentence-heading {
  margin-bottom: 6px;
  color: #f87171;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}
.enlearn-sentence-summary {
  margin-bottom: 8px;
  color: rgba(241,245,249,0.82);
  font-weight: 600;
}
.enlearn-sentence-components {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.enlearn-sentence-component {
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 8px;
  background: rgba(255,255,255,0.025);
}
.enlearn-sentence-component-head {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.enlearn-sentence-role {
  flex: 0 0 auto;
  color: #60a5fa;
  font-size: 11px;
  font-weight: 700;
}
.enlearn-sentence-text {
  min-width: 0;
  color: rgba(241,245,249,0.92);
  font-weight: 600;
  overflow-wrap: anywhere;
}
.enlearn-sentence-meaning {
  margin-top: 3px;
  color: rgba(226,232,240,0.62);
  font-size: 12px;
  line-height: 1.5;
}
.enlearn-sentence-translation {
  padding: 8px 10px;
  border-left: 3px solid #fb5c69;
  background: rgba(248,113,113,0.045);
  line-height: 1.65;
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

@media (max-width: 560px) {
  .enlearn-sentence-components { grid-template-columns: 1fr; }
}
`;
