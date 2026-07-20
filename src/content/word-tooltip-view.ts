import type { WordExplanationFailureReason } from "../shared/types.ts";
import {
  buildSentenceStructureMarkup,
  type SentenceStructurePanelView,
} from "./sentence-structure-view.ts";

export type WordTooltipMode = "collapsed" | "loading" | "expanded" | "fallback";

export interface WordExplanationSnapshot {
  word: string;
  sentence: string;
  text: string;
}

export function getVocabExplanationForSave(
  explanation: WordExplanationSnapshot | undefined,
  word: string,
  sentence: string,
): string | undefined {
  if (!explanation || explanation.word !== word || explanation.sentence !== sentence) return undefined;
  return explanation.text.trim() || undefined;
}

export interface WordTooltipViewModel {
  displayedWord: string;
  phonetic: string;
  definition: string;
  audioUrl: string;
  added: boolean;
  mode: WordTooltipMode;
  explanation?: string;
  fallbackReason?: WordExplanationFailureReason;
  sentencePanel?: SentenceStructurePanelView;
}

export function buildWordTooltipMarkup(view: WordTooltipViewModel): string {
  const isExpanded = view.mode !== "collapsed" || Boolean(view.sentencePanel);
  const addClass = view.added ? "enlearn-pill-active-add" : "enlearn-pill-add";
  const addLabel = view.added ? "已加入" : "+ 生词";
  const actions = [
    `<button class="enlearn-tooltip-pill ${addClass}" type="button">${addLabel}</button>`,
    '<button class="enlearn-tooltip-pill enlearn-pill-know" type="button">掌握了</button>',
  ].join("");
  const mainActions = isExpanded ? "" : actions;
  const analyzeLabel = view.mode !== "collapsed" ? "收起 ▴" : "拆词 ▾";
  const sentenceLabel = view.sentencePanel ? "收起 ▴" : "句型分析";
  const top = [
    `<span class="enlearn-tooltip-name">${escapeHtml(view.displayedWord)}</span>`,
    view.phonetic ? `<span class="enlearn-tooltip-phonetic">/${escapeHtml(view.phonetic)}/</span>` : "",
    `<button class="enlearn-tooltip-audio" type="button" aria-label="播放 ${escapeHtml(view.displayedWord.toLowerCase())} 的发音"><img src="${escapeHtml(view.audioUrl)}" alt=""></button>`,
    `<span class="enlearn-tooltip-def">${escapeHtml(view.definition)}</span>`,
    `<button class="enlearn-tooltip-analyze" type="button" aria-expanded="${view.mode !== "collapsed"}">${analyzeLabel}</button>`,
    `<button class="enlearn-tooltip-sentence-analyze" type="button" aria-expanded="${Boolean(view.sentencePanel)}">${sentenceLabel}</button>`,
    mainActions,
  ].join("");

  if (!isExpanded) {
    return `<div class="enlearn-tooltip-main">${top}</div>`;
  }

  return [
    `<div class="enlearn-tooltip-main">${top}</div>`,
    view.sentencePanel ? buildSentenceStructureMarkup(view.sentencePanel) : buildExplanation(view),
    `<div class="enlearn-tooltip-actions">${actions}</div>`,
  ].join("");
}

export function getWordExplanationCacheKey(word: string, sentence: string): string {
  return `${word.trim().toLowerCase()}\u0000${sentence.trim()}`;
}

export function shouldScheduleTooltipHide(
  mode: WordTooltipMode,
  hasSentencePanel: boolean,
): boolean {
  return mode === "collapsed" && !hasSentencePanel;
}

export function isTooltipActionTarget(target: Element): boolean {
  return Boolean(target.closest("button"));
}

export function shouldApplyWordExplanation(
  activeRequestId: number,
  responseRequestId: number,
  activeWord: string,
  requestedWord: string,
  activeTarget: HTMLElement | null,
  requestedTarget: HTMLElement,
): boolean {
  return activeRequestId === responseRequestId
    && activeWord === requestedWord
    && activeTarget === requestedTarget;
}

function buildExplanation(view: WordTooltipViewModel): string {
  if (view.mode === "loading") {
    return '<div class="enlearn-tooltip-explanation enlearn-tooltip-loading" aria-live="polite">正在拆开这个词…</div>';
  }

  if (view.mode === "fallback") {
    const prefix = failurePrefix(view.fallbackReason);
    return `<div class="enlearn-tooltip-explanation enlearn-tooltip-fallback" aria-live="polite">${escapeHtml(prefix + view.definition)}</div>`;
  }

  return `<div class="enlearn-tooltip-explanation" aria-live="polite">${escapeHtml(view.explanation || "")}</div>`;
}

function failurePrefix(reason?: WordExplanationFailureReason): string {
  switch (reason) {
    case "no_api_key": return "当前未配置 AI，先看离线释义：";
    case "timeout": return "AI 响应超时，先看离线释义：";
    case "permission_error": return "API Key 或模型权限不可用，先看离线释义：";
    case "quota_error": return "套餐额度不足或请求过于频繁，先看离线释义：";
    case "model_error": return "当前模型不可用，先看离线释义：";
    case "invalid_response": return "AI 返回格式暂时无法识别，先看离线释义：";
    default: return "深度讲解暂时加载失败，先看离线释义：";
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
