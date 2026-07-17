import { normalizeSentenceText } from "../shared/sentence-structure-analysis.ts";
import type {
  SentenceStructureAnalysis,
  SentenceStructureResponse,
} from "../shared/types.ts";
import { resolveSentenceForAnalysis } from "./sentence-selection.ts";
import {
  getSentenceStructureCacheKey,
  shouldApplySentenceStructure,
  type SentenceStructurePanelView,
} from "./sentence-structure-view.ts";

interface SentenceStructureActionOptions {
  getTarget: () => HTMLElement | null;
  getContextSentence: () => string;
  getCurrentWord: () => string;
  renderPanel: (panel?: SentenceStructurePanelView) => void;
}

export interface SentenceStructureAction {
  toggle: () => Promise<void>;
  rememberSelection: (text: string) => void;
  clearSelection: () => void;
  resetPanel: () => void;
}

export function createSentenceStructureAction(
  options: SentenceStructureActionOptions,
): SentenceStructureAction {
  const cache = new Map<string, SentenceStructureAnalysis>();
  let selectedText = "";
  let requestId = 0;
  let isOpen = false;

  const resetPanel = (): void => {
    requestId += 1;
    isOpen = false;
  };

  const toggle = async (): Promise<void> => {
    if (isOpen) {
      resetPanel();
      options.renderPanel();
      return;
    }

    const target = options.getTarget();
    if (!target) return;
    const resolution = resolveSentenceForAnalysis(
      selectedText,
      options.getContextSentence(),
      options.getCurrentWord(),
    );
    if (!resolution.ok) {
      isOpen = true;
      const sentence = normalizeSentenceText(selectedText || options.getContextSentence());
      options.renderPanel({ mode: "fallback", sentence, reason: resolution.reason });
      return;
    }

    const sentence = resolution.sentence;
    const cacheKey = getSentenceStructureCacheKey(sentence);
    const cached = cache.get(cacheKey);
    isOpen = true;
    if (cached) {
      options.renderPanel({ mode: "expanded", sentence, analysis: cached });
      return;
    }

    const responseRequestId = ++requestId;
    options.renderPanel({ mode: "loading", sentence });
    let response: SentenceStructureResponse;
    try {
      response = await chrome.runtime.sendMessage({
        type: "analyzeSentenceStructure",
        sentence,
      }) as SentenceStructureResponse;
    } catch {
      response = { ok: false, reason: "request_failed" };
    }

    if (!shouldApplySentenceStructure(
      requestId,
      responseRequestId,
      options.getTarget(),
      target,
    )) return;
    if (response.ok) {
      cache.set(cacheKey, response.analysis);
      options.renderPanel({ mode: "expanded", sentence, analysis: response.analysis });
    } else {
      options.renderPanel({ mode: "fallback", sentence, reason: response.reason });
    }
  };

  return {
    toggle,
    rememberSelection: text => { selectedText = text; },
    clearSelection: () => { selectedText = ""; },
    resetPanel,
  };
}
