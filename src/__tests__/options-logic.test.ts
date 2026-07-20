/**
 * Options 页面逻辑测试
 *
 * 覆盖：
 * 1. 多 Provider 配置类型 (resolveLLMConfig, migrateLLMConfig)
 * 2. useDashboardData 聚合逻辑
 * 3. useSentences 筛选逻辑
 * 4. useReviewData 选句逻辑
 * 5. constants 映射完整性
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "fake-indexeddb/auto";
import {
  resolveLLMConfig,
  migrateLLMConfig,
  normalizeConfig,
  DEFAULT_PROVIDERS,
  PROVIDER_KEYS,
  PROVIDER_META,
} from "../shared/types.ts";
import type {
  LLMMultiConfig,
  LLMConfig,
  ProviderKey,
  LearningRecord,
  PatternKey,
} from "../shared/types.ts";
import {
  openDB,
  closeDB,
  resetDBInstance,
  learningRecordDAO,
  vocabDAO,
  DB_NAME,
} from "../shared/db.ts";
import { PATTERN_LABELS, PROVIDER_GROUPS, PROVIDER_INFO } from "../options/constants.ts";

// ========== resolveLLMConfig ==========

describe("resolveLLMConfig", () => {
  it("resolves Gemini provider correctly", () => {
    const multi: LLMMultiConfig = {
      activeProvider: "gemini",
      providers: {
        ...DEFAULT_PROVIDERS,
        gemini: { apiKey: "test-key", model: "gemini-2.0-flash" },
      },
    };
    const result = resolveLLMConfig(multi);
    expect(result.format).toBe("gemini");
    expect(result.apiKey).toBe("test-key");
    expect(result.baseUrl).toBe("");
    expect(result.model).toBe("gemini-2.0-flash");
  });

  it("resolves ChatGPT provider correctly", () => {
    const multi: LLMMultiConfig = {
      activeProvider: "chatgpt",
      providers: {
        ...DEFAULT_PROVIDERS,
        chatgpt: { apiKey: "sk-xxx", model: "gpt-4o-mini" },
      },
    };
    const result = resolveLLMConfig(multi);
    expect(result.format).toBe("openai-compatible");
    expect(result.apiKey).toBe("sk-xxx");
    expect(result.baseUrl).toBe("https://api.openai.com");
    expect(result.model).toBe("gpt-4o-mini");
  });

  it("resolves DeepSeek provider correctly", () => {
    const multi: LLMMultiConfig = {
      activeProvider: "deepseek",
      providers: {
        ...DEFAULT_PROVIDERS,
        deepseek: { apiKey: "ds-key", model: "deepseek-chat" },
      },
    };
    const result = resolveLLMConfig(multi);
    expect(result.format).toBe("openai-compatible");
    expect(result.baseUrl).toBe("https://api.deepseek.com");
  });

  it("resolves Qwen provider correctly", () => {
    const multi: LLMMultiConfig = {
      activeProvider: "qwen",
      providers: {
        ...DEFAULT_PROVIDERS,
        qwen: { apiKey: "qwen-key", model: "qwen-turbo" },
      },
    };
    const result = resolveLLMConfig(multi);
    expect(result.format).toBe("openai-compatible");
    expect(result.baseUrl).toBe("https://dashscope.aliyuncs.com/compatible-mode");
  });

  it("resolves Kimi provider correctly", () => {
    const multi: LLMMultiConfig = {
      activeProvider: "kimi",
      providers: {
        ...DEFAULT_PROVIDERS,
        kimi: { apiKey: "kimi-key", model: "moonshot-v1-8k" },
      },
    };
    const result = resolveLLMConfig(multi);
    expect(result.format).toBe("openai-compatible");
    expect(result.baseUrl).toBe("https://api.moonshot.cn");
  });

  it.each([
    ["kimi_coding", "https://api.kimi.com/coding", "kimi-for-coding"],
    ["minimax", "https://api.minimaxi.com", "MiniMax-M2.7"],
    ["minimax_coding", "https://api.minimaxi.com", "MiniMax-M2.7"],
    ["mimo", "https://api.xiaomimimo.com", "mimo-v2.5"],
    ["mimo_coding", "https://token-plan-cn.xiaomimimo.com", "mimo-v2.5"],
  ] as const)("resolves %s with its domestic endpoint", (provider, baseUrl, model) => {
    const multi: LLMMultiConfig = {
      activeProvider: provider,
      providers: {
        ...DEFAULT_PROVIDERS,
        [provider]: { apiKey: "provider-key", model },
      },
    };

    expect(resolveLLMConfig(multi)).toEqual({
      format: "openai-compatible",
      apiKey: "provider-key",
      baseUrl,
      model,
    });
  });
});

// ========== migrateLLMConfig ==========

describe("migrateLLMConfig", () => {
  it("passes through new format unchanged", () => {
    const multi: LLMMultiConfig = {
      activeProvider: "chatgpt",
      providers: {
        ...DEFAULT_PROVIDERS,
        chatgpt: { apiKey: "sk-xxx", model: "gpt-4o" },
      },
    };
    const result = migrateLLMConfig(multi);
    expect(result.activeProvider).toBe("chatgpt");
    expect(result.providers.chatgpt.apiKey).toBe("sk-xxx");
  });

  it("migrates old Gemini format", () => {
    const old = { format: "gemini", apiKey: "old-key", baseUrl: "", model: "gemini-2.0-flash" };
    const result = migrateLLMConfig(old);
    expect(result.activeProvider).toBe("gemini");
    expect(result.providers.gemini.apiKey).toBe("old-key");
    expect(result.providers.gemini.model).toBe("gemini-2.0-flash");
  });

  it("migrates old OpenAI format", () => {
    const old = { format: "openai-compatible", apiKey: "sk-old", baseUrl: "https://api.openai.com", model: "gpt-4o-mini" };
    const result = migrateLLMConfig(old);
    expect(result.activeProvider).toBe("chatgpt");
    expect(result.providers.chatgpt.apiKey).toBe("sk-old");
  });

  it("handles undefined/null gracefully", () => {
    const result = migrateLLMConfig(undefined);
    expect(result.activeProvider).toBe("gemini");
    expect(result.providers.gemini.apiKey).toBe("");
  });

  it("handles empty object gracefully", () => {
    const result = migrateLLMConfig({});
    expect(result.activeProvider).toBe("gemini");
  });
});

// ========== normalizeConfig ==========

describe("normalizeConfig", () => {
  it("uses every default for a fresh install", () => {
    const result = normalizeConfig(undefined);

    expect(result.sensitivity).toBe(3);
    expect(result.scanThreshold).toBe("medium");
    expect(result.chunkGranularity).toBe("fine");
    expect(result.chunkIntensity).toBe(5);
    expect(result.disabledSites).toEqual([]);
    expect(result.llm.activeProvider).toBe("gemini");
  });

  it("preserves stored values while filling missing fields", () => {
    const result = normalizeConfig({
      sensitivity: 1,
      disabledSites: ["example.com"],
    });

    expect(result.sensitivity).toBe(1);
    expect(result.scanThreshold).toBe("medium");
    expect(result.disabledSites).toEqual(["example.com"]);
  });

  it("fills missing providers without losing stored provider credentials", () => {
    const result = normalizeConfig({
      llm: {
        activeProvider: "deepseek",
        providers: {
          deepseek: { apiKey: "test-key", model: "deepseek-chat" },
        },
      } as LLMMultiConfig,
    });

    expect(result.llm.providers.deepseek.apiKey).toBe("test-key");
    expect(result.llm.providers.gemini.model).toBe(DEFAULT_PROVIDERS.gemini.model);
  });
});

// ========== Dashboard data aggregation ==========

describe("Dashboard data aggregation", () => {
  let db: IDBDatabase;

  beforeEach(async () => {
    resetDBInstance();
    db = await openDB(indexedDB);
  });

  afterEach(() => {
    closeDB();
    indexedDB.deleteDatabase(DB_NAME);
  });

  it("counts learning records correctly", async () => {
    await learningRecordDAO.add(db, {
      sentence: "Test sentence 1",
      chunked: "Test\n  sentence 1",
      new_words: [],
      pattern_key: "insertion",
    });
    await learningRecordDAO.add(db, {
      sentence: "Test sentence 2",
      chunked: "Test\n  sentence 2",
      new_words: [{ word: "test", definition: "测试" }],
      pattern_key: "nested",
    });

    const all = await learningRecordDAO.getAll(db);
    expect(all.length).toBe(2);
  });

  it("counts vocab by status correctly", async () => {
    await vocabDAO.add(db, {
      word: "emergent",
      status: "new",
      definition: "涌现的",
    });
    await vocabDAO.add(db, {
      word: "validate",
      status: "mastered",
      definition: "验证",
    });

    const all = await vocabDAO.getAll(db);
    const mastered = all.filter((v) => v.status === "mastered");
    expect(all.length).toBe(2);
    expect(mastered.length).toBe(1);
  });

  it("sorts learning records by created_at descending", async () => {
    const r1 = await learningRecordDAO.add(db, {
      sentence: "First",
      chunked: "First",
      new_words: [],
    });
    // Ensure different timestamps (Date.now() can return same ms)
    await new Promise(r => setTimeout(r, 10));
    const r2 = await learningRecordDAO.add(db, {
      sentence: "Second",
      chunked: "Second",
      new_words: [],
    });

    const all = await learningRecordDAO.getAll(db);
    const sorted = [...all].sort((a, b) => b.created_at - a.created_at);
    expect(sorted[0].sentence).toBe("Second");
  });
});

// ========== Sentences filtering ==========

describe("Sentences filtering", () => {
  let db: IDBDatabase;

  beforeEach(async () => {
    resetDBInstance();
    db = await openDB(indexedDB);
  });

  afterEach(() => {
    closeDB();
    indexedDB.deleteDatabase(DB_NAME);
  });

  it("filters by pattern_key correctly", async () => {
    await learningRecordDAO.add(db, {
      sentence: "Insertion sentence",
      chunked: "Insertion\n  sentence",
      new_words: [],
      pattern_key: "insertion",
    });
    await learningRecordDAO.add(db, {
      sentence: "Nested sentence",
      chunked: "Nested\n  sentence",
      new_words: [],
      pattern_key: "nested",
    });
    await learningRecordDAO.add(db, {
      sentence: "Another insertion",
      chunked: "Another\n  insertion",
      new_words: [],
      pattern_key: "insertion",
    });

    const all = await learningRecordDAO.getAll(db);
    const insertions = all.filter((r) => r.pattern_key === "insertion");
    const nested = all.filter((r) => r.pattern_key === "nested");

    expect(all.length).toBe(3);
    expect(insertions.length).toBe(2);
    expect(nested.length).toBe(1);
  });

  it("collects available pattern keys from data", async () => {
    await learningRecordDAO.add(db, {
      sentence: "S1",
      chunked: "S1",
      new_words: [],
      pattern_key: "insertion",
    });
    await learningRecordDAO.add(db, {
      sentence: "S2",
      chunked: "S2",
      new_words: [],
      pattern_key: "contrast",
    });
    await learningRecordDAO.add(db, {
      sentence: "S3",
      chunked: "S3",
      new_words: [],
      // no pattern_key
    });

    const all = await learningRecordDAO.getAll(db);
    const patterns = Array.from(
      new Set(all.map((r) => r.pattern_key).filter(Boolean))
    );
    expect(patterns).toContain("insertion");
    expect(patterns).toContain("contrast");
    expect(patterns.length).toBe(2);
  });
});

// ========== Review data selection ==========

describe("Review data selection", () => {
  let db: IDBDatabase;

  beforeEach(async () => {
    resetDBInstance();
    db = await openDB(indexedDB);
  });

  afterEach(() => {
    closeDB();
    indexedDB.deleteDatabase(DB_NAME);
  });

  it("prefers records with pattern_key + sentence_analysis", async () => {
    const valuable = await learningRecordDAO.add(db, {
      sentence: "Valuable sentence",
      chunked: "Valuable\n  sentence",
      new_words: [],
      pattern_key: "insertion",
      sentence_analysis: "This is why it's hard.",
    });
    await learningRecordDAO.add(db, {
      sentence: "Plain sentence",
      chunked: "Plain sentence",
      new_words: [],
    });

    const all = await learningRecordDAO.getAll(db);
    const valuableOnes = all.filter((r) => r.pattern_key && r.sentence_analysis);
    expect(valuableOnes.length).toBe(1);
    expect(valuableOnes[0].sentence).toBe("Valuable sentence");
  });

  it("falls back to any record when no valuable ones exist", async () => {
    await learningRecordDAO.add(db, {
      sentence: "Plain sentence",
      chunked: "Plain sentence",
      new_words: [],
    });

    const all = await learningRecordDAO.getAll(db);
    const valuable = all.filter((r) => r.pattern_key && r.sentence_analysis);
    expect(valuable.length).toBe(0);
    expect(all.length).toBe(1);
  });

  it("counts weekly sentences correctly", async () => {
    const now = Date.now();
    const weekStart = new Date();
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));

    // This week's record
    await learningRecordDAO.add(db, {
      sentence: "This week",
      chunked: "This week",
      new_words: [],
    });

    const all = await learningRecordDAO.getAll(db);
    const weekRecords = all.filter((r) => r.created_at >= weekStart.getTime());
    expect(weekRecords.length).toBe(1);
  });
});

// ========== Constants completeness ==========

describe("Constants completeness", () => {
  it("PATTERN_LABELS covers all PatternKey values", () => {
    const patternKeys: PatternKey[] = [
      "insertion", "background_first", "nested", "long_list",
      "inverted", "long_subject", "omission", "contrast",
      "condition", "long_modifier", "other",
    ];
    for (const key of patternKeys) {
      expect(PATTERN_LABELS[key]).toBeDefined();
      expect(typeof PATTERN_LABELS[key]).toBe("string");
    }
  });

  it("PROVIDER_INFO covers all 12 providers", () => {
    expect(PROVIDER_KEYS).toHaveLength(12);
    for (const key of PROVIDER_KEYS) {
      expect(PROVIDER_INFO[key]).toBeDefined();
      expect(PROVIDER_INFO[key].models.length).toBeGreaterThan(0);
      expect(PROVIDER_INFO[key].hint.length).toBeGreaterThan(0);
    }
  });

  it("groups existing and new providers into two ordered rows", () => {
    expect(PROVIDER_GROUPS).toEqual([
      ["gemini", "chatgpt", "deepseek", "qwen", "kimi", "glm", "glm_coding"],
      ["kimi_coding", "minimax", "minimax_coding", "mimo", "mimo_coding"],
    ]);
    expect(PROVIDER_INFO.kimi_coding.keyPlaceholder).toContain("Kimi Code");
    expect(PROVIDER_INFO.minimax_coding.keyPlaceholder).toContain("sk-cp-");
    expect(PROVIDER_INFO.mimo_coding.keyPlaceholder).toContain("tp-");
    expect(PROVIDER_INFO.glm.keyPlaceholder).toContain("智谱");
    expect(PROVIDER_INFO.glm_coding.keyPlaceholder).toContain("GLM Coding");
    expect(PROVIDER_INFO.kimi_coding.subscriptionNotice).toContain("编程工具场景");
    expect(PROVIDER_INFO.mimo_coding.subscriptionNotice).toContain("服务条款");
    expect(PROVIDER_INFO.glm_coding.subscriptionNotice).toContain("官方支持的编程工具");
  });

  it("PROVIDER_META covers all 12 providers", () => {
    for (const key of PROVIDER_KEYS) {
      expect(PROVIDER_META[key]).toBeDefined();
      expect(PROVIDER_META[key].label).toBeDefined();
      expect(["gemini", "openai-compatible"]).toContain(PROVIDER_META[key].format);
      expect(["remote", "static"]).toContain(PROVIDER_META[key].modelCatalog);
    }
    expect(PROVIDER_META.kimi_coding.modelCatalog).toBe("static");
    expect(PROVIDER_META.kimi_coding.subscription).toBe(true);
    expect(PROVIDER_META.minimax.subscription).toBe(false);
    expect(PROVIDER_META.minimax_coding.subscription).toBe(true);
    expect(PROVIDER_META.mimo.subscription).toBe(false);
    expect(PROVIDER_META.mimo_coding.subscription).toBe(true);
    expect(PROVIDER_META.glm.baseUrl).toBe("https://open.bigmodel.cn/api/paas/v4");
    expect(PROVIDER_META.glm.subscription).toBe(false);
    expect(PROVIDER_META.glm_coding.baseUrl).toBe("https://open.bigmodel.cn/api/coding/paas/v4");
    expect(PROVIDER_META.glm_coding.subscription).toBe(true);
  });

  it("DEFAULT_PROVIDERS has default model for each provider", () => {
    for (const key of PROVIDER_KEYS) {
      expect(DEFAULT_PROVIDERS[key].model.length).toBeGreaterThan(0);
    }
    expect(DEFAULT_PROVIDERS.kimi_coding.model).toBe("kimi-for-coding");
    expect(DEFAULT_PROVIDERS.minimax.model).toBe("MiniMax-M2.7");
    expect(DEFAULT_PROVIDERS.minimax_coding.model).toBe("MiniMax-M2.7");
    expect(DEFAULT_PROVIDERS.mimo.model).toBe("mimo-v2.5");
    expect(DEFAULT_PROVIDERS.mimo_coding.model).toBe("mimo-v2.5");
    expect(DEFAULT_PROVIDERS.glm.model).toBe("glm-5.2");
    expect(DEFAULT_PROVIDERS.glm_coding.model).toBe("GLM-4.7");
  });
});
