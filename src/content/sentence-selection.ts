import {
  isValidSentenceForStructure,
  normalizeSentenceText,
} from "../shared/sentence-structure-analysis.ts";

export type SentenceResolution =
  | { ok: true; sentence: string; source: "selection" | "context" }
  | { ok: false; reason: "invalid_sentence" };

export function extractSentenceContainingWord(context: string, word: string): string {
  const normalized = normalizeSentenceText(context);
  const sentences = normalized.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(part => part.trim()) ?? [];
  const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = escapedWord ? new RegExp(`\\b${escapedWord}\\b`, "i") : null;
  return sentences.find(part => pattern?.test(part)) ?? normalized;
}

export function resolveSentenceForAnalysis(
  selectedText: string,
  context: string,
  currentWord: string,
): SentenceResolution {
  const hasSelection = selectedText.trim().length > 0;
  const normalizedSelection = normalizeSentenceText(selectedText);
  let sentence = hasSelection
    ? normalizedSelection
    : extractSentenceContainingWord(context, currentWord);

  if (hasSelection && containsMultipleSentences(sentence)) {
    const containingSentence = extractSentenceContainingWord(sentence, currentWord);
    if (containingSentence === normalizedSelection) return { ok: false, reason: "invalid_sentence" };
    sentence = containingSentence;
  }
  if (!isValidSentenceForStructure(sentence)) {
    return { ok: false, reason: "invalid_sentence" };
  }
  return { ok: true, sentence, source: hasSelection ? "selection" : "context" };
}

function containsMultipleSentences(text: string): boolean {
  const parts = text.split(/(?<=[.!?])\s+(?=[A-Z"'])/);
  return parts.filter(part => (part.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length >= 3).length > 1;
}
