import {
  buildWordTooltipMarkup,
  getWordExplanationCacheKey,
  getVocabExplanationForSave,
  shouldScheduleTooltipHide,
  shouldApplyWordExplanation,
  type WordTooltipMode,
  type WordExplanationSnapshot,
} from "./word-tooltip-view.ts";
import type {
  WordAnalysisResponse,
  WordExplanationFailureReason,
} from "../shared/types.ts";
import { createSentenceStructureAction } from "./sentence-structure-action.ts";
import type { SentenceStructurePanelView } from "./sentence-structure-view.ts";
import { bindWordTooltipActions } from "./word-tooltip-actions.ts";
import { bindTooltipShortcuts } from "./tooltip-shortcuts.ts";

interface WordTooltipOptions {
  knownWords: Set<string>;
  phonetics: Record<string, string>;
  lemmas: Record<string, string>;
  canUseShortcuts: () => boolean;
}

export function setupWordTooltip(options: WordTooltipOptions): void {
  const tooltip = document.createElement("div");
  tooltip.className = "enlearn-tooltip";
  document.body.appendChild(tooltip);

  const addedWords = new Set<string>();
  const explanationCache = new Map<string, string>();
  const audioUrl = chrome.runtime.getURL("icons/volume-2.svg");
  let hideTimer: ReturnType<typeof setTimeout> | null = null;
  let currentWord = "";
  let displayedWord = "";
  let currentLemma = "";
  let currentDefinition = "";
  let currentExplanation: WordExplanationSnapshot | undefined;
  let currentSentence = "";
  let currentPhonetic = "";
  let currentTarget: HTMLElement | null = null;
  let mode: WordTooltipMode = "collapsed";
  let sentencePanel: SentenceStructurePanelView | undefined;
  let requestId = 0;

  const cancelHide = (): void => {
    if (!hideTimer) return;
    clearTimeout(hideTimer);
    hideTimer = null;
  };

  const hideTooltip = (): void => {
    requestId += 1;
    tooltip.style.display = "none";
    delete tooltip.dataset.state;
    currentWord = "";
    currentTarget = null;
    mode = "collapsed";
    sentencePanel = undefined;
    sentenceAction.resetPanel();
  };

  const scheduleHide = (): void => {
    cancelHide();
    if (!shouldScheduleTooltipHide(mode, Boolean(sentencePanel))) return;
    hideTimer = setTimeout(() => {
      hideTooltip();
      hideTimer = null;
    }, 150);
  };

  const positionTooltip = (target: HTMLElement): void => {
    const wordRect = target.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    let left = wordRect.left + wordRect.width / 2 - tipRect.width / 2;
    let top = wordRect.top - tipRect.height - 6;

    left = Math.max(4, Math.min(left, window.innerWidth - tipRect.width - 4));
    if (top < 4) top = wordRect.bottom + 6;
    if (top + tipRect.height > window.innerHeight - 4) {
      top = Math.max(4, wordRect.top - tipRect.height - 6);
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  const render = (
    nextMode: WordTooltipMode,
    explanation?: string,
    fallbackReason?: WordExplanationFailureReason,
  ): void => {
    if (!currentTarget) return;
    mode = nextMode;
    tooltip.dataset.state = sentencePanel?.mode ?? nextMode;
    tooltip.classList.toggle(
      "enlearn-tooltip-expanded",
      nextMode !== "collapsed" || Boolean(sentencePanel),
    );
    tooltip.innerHTML = buildWordTooltipMarkup({
      displayedWord,
      phonetic: currentPhonetic,
      definition: currentDefinition,
      audioUrl,
      added: addedWords.has(currentWord),
      mode: nextMode,
      explanation,
      fallbackReason,
      sentencePanel,
    });
    tooltip.style.display = "block";
    positionTooltip(currentTarget);
  };

  const sentenceAction = createSentenceStructureAction({
    getTarget: () => currentTarget,
    getContextSentence: () => currentSentence,
    getCurrentWord: () => currentWord,
    renderPanel: panel => {
      sentencePanel = panel;
      mode = "collapsed";
      render("collapsed");
    },
  });

  const playPronunciation = (): void => {
    if (!currentWord || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentWord);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const markMastered = async (): Promise<void> => {
    if (!currentWord) return;
    const word = currentWord;
    requestId += 1;
    options.knownWords.add(word);

    chrome.runtime.sendMessage({ type: "markMastered", word }).catch(() => {});

    document.querySelectorAll(".enlearn-word").forEach(element => {
      if ((element as HTMLElement).dataset.word?.toLowerCase() !== word) return;
      element.parentNode?.replaceChild(document.createTextNode(element.textContent || ""), element);
    });
    hideTooltip();
  };

  const addToVocabulary = (): void => {
    if (!currentWord) return;
    addedWords.add(currentWord);
    tooltip.querySelectorAll(".enlearn-pill-add").forEach(button => {
      button.textContent = "已加入";
      button.classList.replace("enlearn-pill-add", "enlearn-pill-active-add");
    });
    chrome.runtime.sendMessage({
      type: "addToVocab",
      word: currentWord,
      definition: currentDefinition,
      explanation: getVocabExplanationForSave(currentExplanation, currentWord, currentSentence),
      sentence: currentSentence,
      sourceUrl: window.location.href,
    }).catch(() => {});
  };

  const toggleExplanation = async (): Promise<void> => {
    if (!currentTarget || !currentWord) return;
    if (sentencePanel) {
      sentenceAction.resetPanel();
      sentencePanel = undefined;
    }
    if (mode !== "collapsed") {
      requestId += 1;
      render("collapsed");
      return;
    }

    const requestedWord = currentWord;
    const requestedSentence = currentSentence;
    const requestedTarget = currentTarget;
    const responseRequestId = ++requestId;
    const cacheKey = getWordExplanationCacheKey(requestedWord, requestedSentence);
    const cached = explanationCache.get(cacheKey);
    if (cached) {
      currentExplanation = { word: requestedWord, sentence: requestedSentence, text: cached };
      render("expanded", cached);
      return;
    }

    render("loading");
    let response: WordAnalysisResponse;
    try {
      response = await chrome.runtime.sendMessage({
        type: "analyzeWord",
        word: currentWord,
        lemma: currentLemma,
        definition: currentDefinition,
        sentence: currentSentence,
      }) as WordAnalysisResponse;
    } catch {
      response = { ok: false, reason: "request_failed" };
    }

    if (!shouldApplyWordExplanation(
      requestId,
      responseRequestId,
      currentWord,
      requestedWord,
      currentTarget,
      requestedTarget,
    )) return;

    if (response.ok && response.explanation.trim()) {
      const explanation = response.explanation.trim();
      explanationCache.set(cacheKey, explanation);
      currentExplanation = { word: requestedWord, sentence: requestedSentence, text: explanation };
      render("expanded", explanation);
      return;
    }
    render("fallback", undefined, response.ok ? "request_failed" : response.reason);
  };

  tooltip.addEventListener("mouseenter", cancelHide);
  tooltip.addEventListener("mouseleave", scheduleHide);
  const toggleSentenceAnalysis = (): void => {
    requestId += 1;
    void sentenceAction.toggle();
  };
  const actionBinding = bindWordTooltipActions(tooltip, {
    onInteract: cancelHide,
    onAnalyze: () => { void toggleExplanation(); },
    onSentenceAnalyze: toggleSentenceAnalysis,
    onAudio: playPronunciation,
    onAdd: addToVocabulary,
    onKnow: () => { void markMastered(); },
  });
  void bindTooltipShortcuts({
    canUse: options.canUseShortcuts,
    isTooltipVisible: () => tooltip.style.display !== "none",
    hasCurrentTarget: () => currentTarget !== null,
    onAnalyzeWord: () => { void toggleExplanation(); },
    onAnalyzeSentence: toggleSentenceAnalysis,
  });

  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) sentenceAction.rememberSelection(selection.toString());
  });
  document.addEventListener("pointerdown", event => {
    if (tooltip.contains(event.target as Node)) return;
    sentenceAction.clearSelection();
    if (!shouldScheduleTooltipHide(mode, Boolean(sentencePanel))) hideTooltip();
  });
  document.addEventListener("click", event => {
    const word = (event.target as Element).closest?.(".enlearn-word");
    const link = word?.closest("a[href]");
    if (!link || getComputedStyle(link).pointerEvents !== "none") return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  document.addEventListener("mouseover", event => {
    if (actionBinding.shouldIgnoreWordHover(event)) return;
    const wordElement = (event.target as Element).closest?.(".enlearn-word") as HTMLElement | null;
    if (!wordElement) return;
    const definition = wordElement.dataset.def;
    if (!definition) return;

    cancelHide();
    if (currentTarget === wordElement && tooltip.style.display !== "none") return;
    if (!tooltip.isConnected) document.body.appendChild(tooltip);

    requestId += 1;
    sentenceAction.resetPanel();
    sentencePanel = undefined;
    displayedWord = wordElement.dataset.word || wordElement.textContent || "";
    currentWord = displayedWord.trim().toLowerCase();
    currentLemma = options.lemmas[currentWord] || currentWord;
    currentDefinition = definition;
    currentExplanation = undefined;
    currentSentence = findContextSentence(wordElement);
    currentPhonetic = options.phonetics[currentWord] || options.phonetics[currentLemma] || "";
    currentTarget = wordElement;
    render("collapsed");
  });

  document.addEventListener("mouseout", event => {
    if ((event.target as Element).closest?.(".enlearn-word")) scheduleHide();
  });
}

function findContextSentence(target: HTMLElement): string {
  const chunk = target.closest(".enlearn-chunked") as HTMLElement | null;
  const original = chunk?.dataset.original?.trim();
  if (original) return original;

  const container = target.closest("p, li, td, h1, h2, h3, h4, h5, h6, blockquote, div");
  return (container?.textContent || target.textContent || "").trim();
}
