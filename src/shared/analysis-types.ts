export type WordExplanationFailureReason =
  | "no_api_key"
  | "timeout"
  | "permission_error"
  | "quota_error"
  | "model_error"
  | "invalid_response"
  | "request_failed";

export type WordAnalysisResponse =
  | { ok: true; explanation: string }
  | { ok: false; reason: WordExplanationFailureReason };

export type SentenceComponentRole =
  | "subject"
  | "predicate"
  | "object"
  | "complement"
  | "attribute"
  | "adverbial"
  | "clause"
  | "other";

export interface SentenceStructureComponent {
  role: SentenceComponentRole;
  label: string;
  text: string;
  meaning: string;
}

export interface SentenceStructureAnalysis {
  structure: string;
  components: SentenceStructureComponent[];
  translation: string;
}

export type SentenceStructureFailureReason = "no_api_key" | "invalid_sentence" | "request_failed";

export type SentenceStructureResponse =
  | { ok: true; analysis: SentenceStructureAnalysis }
  | { ok: false; reason: SentenceStructureFailureReason };

export interface ChunkResult {
  original: string;
  chunked: string;
  isSimple: boolean;
  newWords: { word: string; definition: string }[];
  sentenceAnalysis?: string;
  expressionTips?: string;
}

export interface CacheEntry {
  hash: string;
  result: ChunkResult;
  timestamp: number;
}

export const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

export interface FullAnalysisResult {
  chunked: string;
  pattern_key: string;
  sentence_analysis: string;
  expression_tips: string;
  new_words: { word: string; definition: string }[];
  is_worth_practicing: boolean;
}
