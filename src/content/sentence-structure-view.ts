import { normalizeSentenceText } from "../shared/sentence-structure-analysis.ts";
import type {
  SentenceStructureAnalysis,
  SentenceStructureFailureReason,
} from "../shared/types.ts";

export interface SentenceStructurePanelView {
  mode: "loading" | "expanded" | "fallback";
  sentence: string;
  analysis?: SentenceStructureAnalysis;
  reason?: SentenceStructureFailureReason;
}

export function buildSentenceStructureMarkup(view: SentenceStructurePanelView): string {
  const original = `<div class="enlearn-sentence-original">${escapeHtml(view.sentence)}</div>`;
  if (view.mode === "loading") {
    return panel(`${original}<div class="enlearn-sentence-loading" aria-live="polite">正在分析句子结构…</div>`);
  }
  if (view.mode === "fallback") {
    return panel(`${original}<div class="enlearn-sentence-fallback" aria-live="polite">${fallbackText(view.reason)}</div>`);
  }

  const analysis = view.analysis;
  if (!analysis) return panel(`${original}<div class="enlearn-sentence-fallback">句型分析暂时失败，请重试。</div>`);
  const components = analysis.components.map(component => `
    <div class="enlearn-sentence-component" data-role="${component.role}">
      <div class="enlearn-sentence-component-head">
        <span class="enlearn-sentence-role">${escapeHtml(component.label)}</span>
        <span class="enlearn-sentence-text">${escapeHtml(component.text)}</span>
      </div>
      <div class="enlearn-sentence-meaning">${escapeHtml(component.meaning)}</div>
    </div>`).join("");
  return panel(`${original}
    <section class="enlearn-sentence-section">
      <div class="enlearn-sentence-heading">句子结构</div>
      <div class="enlearn-sentence-summary">${escapeHtml(analysis.structure)}</div>
      <div class="enlearn-sentence-components">${components}</div>
    </section>
    <section class="enlearn-sentence-section enlearn-sentence-translation">
      <div class="enlearn-sentence-heading">整句翻译</div>
      <div>${escapeHtml(analysis.translation)}</div>
    </section>`);
}

export function getSentenceStructureCacheKey(sentence: string): string {
  return normalizeSentenceText(sentence);
}

export function shouldApplySentenceStructure(
  activeRequestId: number,
  responseRequestId: number,
  activeTarget: HTMLElement | null,
  requestedTarget: HTMLElement,
): boolean {
  return activeRequestId === responseRequestId && activeTarget === requestedTarget;
}

function panel(content: string): string {
  return `<div class="enlearn-sentence-structure-panel">${content}</div>`;
}

function fallbackText(reason?: SentenceStructureFailureReason): string {
  if (reason === "no_api_key") return "请先在设置中配置 AI，再使用句型分析。";
  if (reason === "invalid_sentence") return "请选择一句完整的英文句子（3–120 词）。";
  return "句型分析暂时失败，请重试。";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
