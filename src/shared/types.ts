import {
  DEFAULT_PROVIDERS,
  migrateLLMConfig,
  type LLMMultiConfig,
  type ProviderKey,
} from "./providers.ts";

export {
  DEFAULT_PROVIDERS,
  PROVIDER_KEYS,
  PROVIDER_META,
  migrateLLMConfig,
  resolveLLMConfig,
  type LLMConfig,
  type LLMMultiConfig,
  type ProviderConfig,
  type ProviderKey,
  type ProviderMeta,
} from "./providers.ts";

export {
  CACHE_TTL,
  type CacheEntry,
  type ChunkResult,
  type FullAnalysisResult,
  type SentenceComponentRole,
  type SentenceStructureAnalysis,
  type SentenceStructureComponent,
  type SentenceStructureFailureReason,
  type SentenceStructureResponse,
  type WordAnalysisResponse,
  type WordExplanationFailureReason,
} from "./analysis-types.ts";

// ========== 插件配置 ==========

export const VOCAB_LEVELS = [
  "all",
  "junior",
  "senior",
  "gaokao",
  "cet4",
  "cet6",
  "postgraduate",
  "advanced",
] as const;

export type VocabLevel = typeof VOCAB_LEVELS[number];

export interface BaitConfig {
  llm: LLMMultiConfig;
  sensitivity: number; // 1-5，自动处理灵敏度
  scanThreshold: "short" | "medium" | "long"; // 自动处理最小词数阈值
  chunkGranularity: "coarse" | "medium" | "fine"; // 拆分颗粒度
  chunkIntensity: number; // 1-5，渲染力度
  disabledSites: string[]; // hostname 黑名单
  globalEnabled: boolean; // 扩展总开关
  vocabLevel: VocabLevel; // 生词标注门槛
}

export const DEFAULT_CONFIG: BaitConfig = {
  llm: {
    activeProvider: "gemini",
    providers: { ...DEFAULT_PROVIDERS },
  },
  sensitivity: 3,
  scanThreshold: "medium",
  chunkGranularity: "fine",
  chunkIntensity: 5,
  disabledSites: [],
  globalEnabled: true,
  vocabLevel: "all",
};

/**
 * 将持久化的部分配置补全为可安全使用的完整配置。
 * Background、Popup 和 Options 必须共享这一个入口，避免新装状态不一致。
 */
export function normalizeConfig(raw?: Partial<BaitConfig>): BaitConfig {
  const migratedLLM = migrateLLMConfig(raw?.llm);
  const providers = { ...DEFAULT_PROVIDERS };

  for (const provider of Object.keys(DEFAULT_PROVIDERS) as ProviderKey[]) {
    providers[provider] = {
      ...DEFAULT_PROVIDERS[provider],
      ...migratedLLM.providers?.[provider],
    };
  }

  const vocabLevel = VOCAB_LEVELS.includes(raw?.vocabLevel as VocabLevel)
    ? raw!.vocabLevel as VocabLevel
    : DEFAULT_CONFIG.vocabLevel;

  return {
    ...DEFAULT_CONFIG,
    ...raw,
    llm: {
      activeProvider: migratedLLM.activeProvider,
      providers,
    },
    disabledSites: Array.isArray(raw?.disabledSites)
      ? [...raw.disabledSites]
      : [],
    globalEnabled: typeof raw?.globalEnabled === "boolean"
      ? raw.globalEnabled
      : DEFAULT_CONFIG.globalEnabled,
    vocabLevel,
  };
}

// ========== Content Script ↔ Service Worker 消息 ==========

export type Message =
  | { type: "chunk"; sentences: string[]; source_url?: string }
  | { type: "analyzeWord"; word: string; lemma: string; definition: string; sentence: string }
  | { type: "analyzeSentenceStructure"; sentence: string }
  | { type: "hasApiKey" }
  | { type: "getConfig" }
  | { type: "updateConfig"; config: Partial<BaitConfig> }
  | { type: "setGlobalEnabled"; enabled: boolean }
  | { type: "checkActive" }
  | { type: "toggleSite"; hostname: string }
  | { type: "pauseTab"; tabId: number }
  | { type: "resumeTab"; tabId: number }
  | { type: "getTabState"; tabId: number; hostname: string }
  | { type: "addToVocab"; word: string; definition: string; explanation?: string; sentence: string; sourceUrl: string }
  | { type: "markMastered"; word: string }
  | { type: "saveSentence"; text: string; source_url: string; source_hostname: string; manual: boolean; new_words: string[] }
  | { type: "analyzeSentences"; sentenceIds: string[] };

export type BackgroundMessage =
  | { type: "activate" }
  | { type: "deactivate" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "sentenceAnalyzed"; pendingId: string; learningRecord: LearningRecord }
  | { type: "sentenceAnalysisFailed"; pendingId: string; error: string };

// ========== IndexedDB 数据层（10 张表） ==========

/** 生词状态 */
export type VocabStatus = "new" | "learning" | "mastered";

/** vocab — 生词表 */
export interface VocabRecord {
  id: string; // UUID
  word: string;
  status: VocabStatus;
  phonetic?: string;
  definition?: string; // 释义（含行业义项）
  encounter_count: number; // 遭遇次数
  first_seen_at: number;
  saved_at?: number; // 用户明确点击“+ 生词”的时间
  mastered_at?: number;
  updated_at: number;
  is_dirty: boolean;
}

/** vocab_contexts — 生词出处（每次遭遇记一条） */
export interface VocabContextRecord {
  id: string; // UUID
  vocab_id: string;
  sentence: string; // 出现的原句
  context_definition: string; // 语境释义
  source_url: string;
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}

/** 句式类型 key（与 PRD 对齐） */
export type PatternKey =
  | "insertion"
  | "background_first"
  | "nested"
  | "long_list"
  | "inverted"
  | "long_subject"
  | "omission"
  | "contrast"
  | "condition"
  | "long_modifier"
  | "other";

/** patterns — 句式类型 */
export interface PatternRecord {
  id: string; // UUID
  key: PatternKey;
  count: number; // 遇到次数
  updated_at: number;
  is_dirty: boolean;
}

/** pattern_examples — 句式实例 */
export interface PatternExampleRecord {
  id: string; // UUID
  pattern_id: string;
  sentence: string;
  chunked: string;
  explanation?: string;
  source_url?: string;
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}

/** learning_records — 阅读记录（只记 LLM 处理过的复杂句子） */
export interface LearningRecord {
  id: string; // UUID
  sentence: string;
  chunked: string;
  sentence_analysis?: string; // 句式讲解
  expression_tips?: string; // 学会表达
  pattern_key?: PatternKey;
  new_words: { word: string; definition: string }[];
  source_url?: string;
  llm_provider?: string;
  tokens_used?: number;
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}

/** settings — 键值对设置（学习系统用） */
export interface SettingsRecord {
  key: string; // 主键
  value: unknown;
  updated_at: number;
  is_dirty: boolean;
}

/** weekly_reports — 周报缓存 */
export interface WeeklyReportRecord {
  id: string; // UUID
  week_start: string; // ISO date，如 "2026-02-23"
  content: string; // LLM 生成的周报文本
  stats: {
    total_sentences: number;
    total_new_words: number;
    pattern_distribution: Record<string, number>;
    top_words: { word: string; count: number }[];
  };
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}

/** review_items — 间隔重复队列（SM-2 算法） */
export interface ReviewItemRecord {
  id: string; // UUID
  type: "sentence" | "word";
  reference_id: string; // 关联 learning_records.id 或 vocab.id
  ease_factor: number; // SM-2 难度系数，默认 2.5
  interval: number; // 当前间隔（天）
  repetitions: number; // 连续正确次数
  next_review_at: number; // 下次复习时间戳
  last_reviewed_at?: number;
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}

/** wallpaper_records — 壁纸生成记录 */
export interface WallpaperRecord {
  id: string; // UUID
  sentence: string;
  image_data?: string; // base64 或 blob URL
  style?: string;
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}

/** pending_sentences — 待分析句子（浏览时静默采集） */
export interface PendingSentenceRecord {
  id: string; // UUID
  text: string;
  source_url: string;
  source_hostname: string;
  manual: boolean;
  new_words: string[]; // 只存词，不存释义（释义后续由 LLM 给）
  analyzed: boolean;
  created_at: number;
  updated_at: number;
  is_dirty: boolean;
}
