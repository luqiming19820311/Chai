import { describe, expect, it } from "vitest";
import {
  extractSentenceContainingWord,
  resolveSentenceForAnalysis,
} from "../content/sentence-selection.ts";

describe("extractSentenceContainingWord", () => {
  it("从多句上下文中取当前单词所在的完整句子", () => {
    const context = "The first launch failed. Monogram launched the same day, promising a visual AI. Readers noticed.";

    expect(extractSentenceContainingWord(context, "Monogram"))
      .toBe("Monogram launched the same day, promising a visual AI.");
  });

  it("找不到当前单词时返回规范化后的上下文", () => {
    expect(extractSentenceContainingWord("  A useful sentence   remains here. ", "missing"))
      .toBe("A useful sentence remains here.");
  });
});

describe("resolveSentenceForAnalysis", () => {
  const context = "Monogram launched the same day, promising a visual AI.";

  it("有效选区优先于当前上下文句", () => {
    expect(resolveSentenceForAnalysis("  Another selected   English sentence works. ", context, "Monogram"))
      .toEqual({ ok: true, sentence: "Another selected English sentence works.", source: "selection" });
  });

  it("无选区时回退到当前单词所在句", () => {
    expect(resolveSentenceForAnalysis("", context, "Monogram"))
      .toEqual({ ok: true, sentence: context, source: "context" });
  });

  it("有明确但无效的选区时不静默回退", () => {
    expect(resolveSentenceForAnalysis("你好", context, "Monogram"))
      .toEqual({ ok: false, reason: "invalid_sentence" });
  });

  it("拒绝明显包含多个完整句子的选区", () => {
    expect(resolveSentenceForAnalysis(
      "The first selected sentence works. Another selected sentence follows.",
      context,
      "Monogram",
    )).toEqual({ ok: false, reason: "invalid_sentence" });
  });

  it("社交网站选区包含元数据和多句时提取当前单词所在句", () => {
    const selected = "Eren Chen @ErenChenAI · 17h My favorite moment from the entire URKL Robot Fight! One brutal kick sent the robot's head hanging loose. and it somehow kept fighting like nothing happened";

    expect(resolveSentenceForAnalysis(selected, selected, "happened")).toEqual({
      ok: true,
      sentence: "and it somehow kept fighting like nothing happened",
      source: "selection",
    });
  });
});
