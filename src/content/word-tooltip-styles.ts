export const WORD_TOOLTIP_STYLES = `
/* 全局单词浮窗 — position:fixed 挂在 body，避免被网页容器裁剪 */
.enlearn-tooltip {
  --enlearn-tooltip-bg: #0f0f1a;
  --enlearn-tooltip-text: #e2e8f0;
  --enlearn-tooltip-strong: rgba(241,245,249,0.92);
  --enlearn-tooltip-copy: rgba(241,245,249,0.82);
  --enlearn-tooltip-muted: rgba(226,232,240,0.62);
  --enlearn-tooltip-faint: rgba(255,255,255,0.42);
  --enlearn-tooltip-line: rgba(255,255,255,0.1);
  --enlearn-tooltip-surface: rgba(255,255,255,0.04);
  --enlearn-tooltip-blue: #60a5fa;
  --enlearn-tooltip-accent: #34c97a;
  --enlearn-tooltip-green: #4ade80;
  position: fixed;
  display: none;
  box-sizing: border-box;
  max-width: calc(100vw - 8px);
  padding: 7px 10px;
  border: 1px solid var(--enlearn-tooltip-line);
  border-radius: 10px;
  background: var(--enlearn-tooltip-bg);
  color: var(--enlearn-tooltip-text);
  font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  white-space: nowrap;
  z-index: 2147483647;
  pointer-events: auto;
  box-shadow: 0 4px 20px rgba(0,0,0,0.4);
}

[data-bai-theme="light"] .enlearn-tooltip {
  --enlearn-tooltip-bg: #fffdfa;
  --enlearn-tooltip-text: #302b2b;
  --enlearn-tooltip-strong: rgba(48,43,43,0.92);
  --enlearn-tooltip-copy: rgba(48,43,43,0.82);
  --enlearn-tooltip-muted: rgba(48,43,43,0.62);
  --enlearn-tooltip-faint: rgba(48,43,43,0.48);
  --enlearn-tooltip-line: rgba(63,43,43,0.13);
  --enlearn-tooltip-surface: rgba(63,43,43,0.055);
  --enlearn-tooltip-blue: #2563eb;
  --enlearn-tooltip-accent: #0a8f4d;
  --enlearn-tooltip-green: #16834a;
  box-shadow: 0 4px 18px rgba(53,33,33,0.18);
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
  color: var(--enlearn-tooltip-blue);
  font-weight: 650;
  white-space: nowrap;
}

.enlearn-tooltip-phonetic {
  color: var(--enlearn-tooltip-faint);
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

.enlearn-tooltip-analyze,
.enlearn-tooltip-sentence-analyze {
  padding: 1px 0;
  border: 0;
  background: transparent;
  color: var(--enlearn-tooltip-faint);
  font: 600 12px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  cursor: pointer;
  white-space: nowrap;
}

.enlearn-tooltip-analyze:hover,
.enlearn-tooltip-analyze:focus-visible,
.enlearn-tooltip-sentence-analyze:hover,
.enlearn-tooltip-sentence-analyze:focus-visible { color: var(--enlearn-tooltip-accent); }

.enlearn-tooltip-sentence-analyze {
  padding: 1px 7px;
  border: 1px solid rgba(52,201,122,0.22);
  border-radius: 9px;
}

.enlearn-tooltip-explanation {
  margin-top: 12px;
  padding: 3px 8px 3px 14px;
  border-left: 3px solid #16a563;
  color: var(--enlearn-tooltip-strong);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.enlearn-tooltip-loading,
.enlearn-tooltip-fallback { color: var(--enlearn-tooltip-muted); }

.enlearn-tooltip-loading::after {
  content: "";
  display: inline-block;
  width: 1em;
  height: 1em;
  margin-left: 6px;
  border: 2px solid var(--enlearn-tooltip-line);
  border-top-color: var(--enlearn-tooltip-blue);
  border-radius: 50%;
  vertical-align: -2px;
  animation: enlearn-tooltip-spin 0.8s linear infinite;
}

.enlearn-sentence-structure-panel {
  margin-top: 12px;
  color: var(--enlearn-tooltip-strong);
  white-space: normal;
}

.enlearn-sentence-original {
  padding: 9px 11px;
  border-radius: 8px;
  background: var(--enlearn-tooltip-surface);
  color: var(--enlearn-tooltip-copy);
  font-size: 13px;
  line-height: 1.55;
}

.enlearn-sentence-loading,
.enlearn-sentence-fallback {
  margin-top: 12px;
  padding: 5px 8px 5px 14px;
  border-left: 3px solid #16a563;
  color: var(--enlearn-tooltip-muted);
  line-height: 1.6;
}

.enlearn-sentence-loading::after {
  content: "";
  display: inline-block;
  width: 1em;
  height: 1em;
  margin-left: 7px;
  border: 2px solid var(--enlearn-tooltip-line);
  border-top-color: var(--enlearn-tooltip-blue);
  border-radius: 50%;
  vertical-align: -2px;
  animation: enlearn-tooltip-spin 0.8s linear infinite;
}

.enlearn-sentence-section { margin-top: 13px; }
.enlearn-sentence-heading {
  margin-bottom: 6px;
  color: var(--enlearn-tooltip-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}
.enlearn-sentence-summary {
  margin-bottom: 8px;
  color: var(--enlearn-tooltip-copy);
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
  border: 1px solid var(--enlearn-tooltip-line);
  border-radius: 8px;
  background: var(--enlearn-tooltip-surface);
}
.enlearn-sentence-component-head {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.enlearn-sentence-role {
  flex: 0 0 auto;
  color: var(--enlearn-tooltip-blue);
  font-size: 11px;
  font-weight: 700;
}
.enlearn-sentence-text {
  min-width: 0;
  color: var(--enlearn-tooltip-strong);
  font-weight: 600;
  overflow-wrap: anywhere;
}
.enlearn-sentence-meaning {
  margin-top: 3px;
  color: var(--enlearn-tooltip-muted);
  font-size: 12px;
  line-height: 1.5;
}
.enlearn-sentence-translation {
  padding: 8px 10px;
  border-left: 3px solid #16a563;
  background: rgba(52,201,122,0.045);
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
  border: 1px solid var(--enlearn-tooltip-line);
  border-radius: 12px;
  background: transparent;
  color: var(--enlearn-tooltip-muted);
  font: 500 11px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s, background 0.15s;
  flex-shrink: 0;
}

.enlearn-pill-add:hover,
.enlearn-pill-add:focus-visible,
.enlearn-pill-active-add {
  color: var(--enlearn-tooltip-blue);
  border-color: rgba(96,165,250,0.5);
  background: rgba(96,165,250,0.14);
}

.enlearn-pill-active-add { cursor: default; }
.enlearn-pill-know:hover,
.enlearn-pill-know:focus-visible {
  color: var(--enlearn-tooltip-green);
  border-color: rgba(74,222,128,0.5);
  background: rgba(74,222,128,0.13);
}

@keyframes enlearn-tooltip-spin { to { transform: rotate(360deg); } }

@media (max-width: 560px) {
  .enlearn-sentence-components { grid-template-columns: 1fr; }
}
`;
