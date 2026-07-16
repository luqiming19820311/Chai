import { describe, it, expect, beforeEach } from "vitest";
import {
  loadFrequencyList,
  loadDictionary,
  loadLemmaMap,
  loadVocabularyLevels,
  annotateWords,
  isCommonWord,
  toNewWordsFormat,
  resetAll,
} from "../shared/vocab";

import frequencyWords from "../../tests/fixtures/word-frequency-test.json";
import dictEntries from "../../tests/fixtures/dict-test.json";
import productionDictionary from "../../data/dict-ecdict.json";
import productionLemmaMap from "../../data/lemma-map.json";
import productionVocabularyLevels from "../../data/vocab-levels.json";

beforeEach(() => {
  resetAll();
  loadFrequencyList(frequencyWords);
  loadDictionary(dictEntries);
  loadVocabularyLevels({
    algorithm: 1,
    heuristic: 2,
    refactor: 3,
    immutable: 4,
    paradigm: 5,
    ubiquitous: 6,
    interoperability: 7,
  });
});

// ========== 验收标准：基础过滤 ==========

describe("基础过滤", () => {
  it("无离线释义的词不标注", () => {
    const result = annotateWords(
      "The team will develop a new project for the company.",
      new Set(),
    );
    expect(result).toEqual([]);
  });

  it("超出词频表的词标注", () => {
    const result = annotateWords(
      "The algorithm uses a heuristic approach to refactor the codebase.",
      new Set(),
    );
    const annotatedWords = result.map(a => a.word);
    expect(annotatedWords).toContain("algorithm");
    expect(annotatedWords).toContain("heuristic");
    expect(annotatedWords).toContain("refactor");
  });

  it("isCommonWord 正确判断", () => {
    expect(isCommonWord("the")).toBe(true);
    expect(isCommonWord("algorithm")).toBe(false);
    expect(isCommonWord("The")).toBe(true); // 大小写不敏感
  });

  it("尽量标注包含有释义的短词和缩写", () => {
    loadDictionary({ a: "art. 一个", ai: "n. 人工智能", to: "prep. 到" });
    loadVocabularyLevels({ a: 1, ai: 7, to: 1 });

    expect(annotateWords("A AI to", new Set(), "all").map(item => item.word))
      .toEqual(["a", "ai", "to"]);
    expect(annotateWords("A AI to", new Set(), "junior").map(item => item.word))
      .toEqual(["ai"]);
  });

  it("纯数字不标注", () => {
    const result = annotateWords("There are 12345 items.", new Set());
    const annotatedWords = result.map(a => a.word);
    expect(annotatedWords).not.toContain("12345");
  });
});

describe("分级词汇过滤", () => {
  const text = "Algorithm heuristic refactor immutable paradigm ubiquitous interoperability obfuscate.";

  it("尽量标注位于第一档且标注数量最多", () => {
    const result = annotateWords(text, new Set(), "all");
    expect(result.map(item => item.word)).toEqual([
      "algorithm",
      "heuristic",
      "refactor",
      "immutable",
      "paradigm",
      "ubiquitous",
      "interoperability",
      "obfuscate",
    ]);
  });

  it("八档结果按累计门槛只减不增", () => {
    const levels = [
      "all",
      "junior",
      "senior",
      "gaokao",
      "cet4",
      "cet6",
      "postgraduate",
      "advanced",
    ] as const;
    const counts = levels.map(level => annotateWords(text, new Set(), level).length);
    expect(counts).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it("词形变化按原形等级过滤", () => {
    loadVocabularyLevels({ deploy: 4 });
    loadDictionary({ ...dictEntries, deploy: "v. 部署" });
    expect(annotateWords("The system deployed safely.", new Set(), "gaokao").map(item => item.word))
      .toContain("deployed");
    expect(annotateWords("The system deployed safely.", new Set(), "cet4").map(item => item.word))
      .not.toContain("deployed");
  });

  it("所有档位始终跳过已掌握词", () => {
    expect(annotateWords("Obfuscate this value.", new Set(["obfuscate"]), "all"))
      .toEqual([]);
  });
});

describe("尽量标注回归", () => {
  it("标注截图段落中所有有离线释义的单词", () => {
    resetAll();
    loadDictionary(productionDictionary);
    loadLemmaMap(productionLemmaMap);
    loadVocabularyLevels(productionVocabularyLevels);

    const text = [
      "One Aqara Forum member created a World Cup automation that:",
      "Detects live matches via a custom API.",
      "Uses AI to generate team-inspired lighting.",
      "Adjusts brightness before kickoff.",
      "Announces the start of each match automatically.",
      "A great example of event-driven smart home automation.",
    ].join(" ");

    const annotations = annotateWords(text, new Set(), "all");
    const words = annotations.map(item => item.word);

    expect(words).toHaveLength(39);
    expect(words).not.toContain("aqara");
    expect(words).toEqual(expect.arrayContaining([
      "a", "of", "to", "ai", "api", "team", "inspired", "event", "driven",
    ]));
    expect(annotations.find(item => item.word === "uses")?.definition).toContain("使用");
  });
});

// ========== 验收标准：AI 义项已合并到词典 ==========

describe("AI义项合并到词典", () => {
  it("含 AI 义项的词通过词典标注", () => {
    const result = annotateWords(
      "The model suffers from hallucination during inference.",
      new Set(),
    );
    const hallucination = result.find(a => a.word === "hallucination");
    expect(hallucination).toBeDefined();
    expect(hallucination!.definition).toContain("[AI]");

    const inference = result.find(a => a.word === "inference");
    expect(inference).toBeDefined();
    expect(inference!.definition).toContain("[AI]");
  });

  it("词典释义同时包含通用和 AI 义项", () => {
    const result = annotateWords(
      "The latent space representation captures semantic features.",
      new Set(),
    );
    const latent = result.find(a => a.word === "latent");
    expect(latent).toBeDefined();
    // 既有通用释义又有 AI 释义
    expect(latent!.definition).toContain("潜在的");
    expect(latent!.definition).toContain("[AI]");
  });

  it("纯 AI 术语也能通过词典标注", () => {
    const result = annotateWords(
      "Backpropagation and overfitting are key ML concepts.",
      new Set(),
    );
    const bp = result.find(a => a.word === "backpropagation");
    expect(bp).toBeDefined();
    expect(bp!.definition).toContain("反向传播");

    const of_ = result.find(a => a.word === "overfitting");
    expect(of_).toBeDefined();
    expect(of_!.definition).toContain("过拟合");
  });
});

// ========== 验收标准：已知词跳过 ==========

describe("已知词跳过", () => {
  it("标记为已掌握的词不再标注", () => {
    const known = new Set(["algorithm", "refactor"]);
    const result = annotateWords(
      "The algorithm helps refactor the infrastructure for better deployment.",
      known,
    );
    const annotatedWords = result.map(a => a.word);
    expect(annotatedWords).not.toContain("algorithm");
    expect(annotatedWords).not.toContain("refactor");
    // infrastructure 和 deployment 不在已知词中，应该被标注
    expect(annotatedWords).toContain("infrastructure");
    expect(annotatedWords).toContain("deployment");
  });

  it("已知词大小写不敏感", () => {
    const known = new Set(["algorithm"]);
    const result = annotateWords("Algorithm is important.", known);
    const annotatedWords = result.map(a => a.word);
    expect(annotatedWords).not.toContain("algorithm");
  });

  it("空已知词集不影响标注", () => {
    const result = annotateWords(
      "The algorithm uses heuristic methods.",
      new Set(),
    );
    expect(result.length).toBeGreaterThan(0);
  });
});

// ========== 辅助功能 ==========

describe("辅助功能", () => {
  it("toNewWordsFormat 正确转换", () => {
    const annotations = annotateWords(
      "The algorithm uses immutable data.",
      new Set(),
    );
    const newWords = toNewWordsFormat(annotations);
    expect(newWords.length).toBe(annotations.length);
    for (const nw of newWords) {
      expect(nw).toHaveProperty("word");
      expect(nw).toHaveProperty("definition");
    }
  });

  it("同一词不重复标注", () => {
    const result = annotateWords(
      "The algorithm is a good algorithm. Another algorithm here.",
      new Set(),
    );
    const algorithmAnnotations = result.filter(a => a.word === "algorithm");
    expect(algorithmAnnotations.length).toBe(1);
  });

  it("未加载数据时返回空数组", () => {
    resetAll();
    const result = annotateWords("The algorithm is great.", new Set());
    expect(result).toEqual([]);
  });

  it("无英文单词的文本返回空", () => {
    const result = annotateWords("这是一段中文文本 12345", new Set());
    expect(result).toEqual([]);
  });
});
