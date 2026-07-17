import { describe, expect, it } from "vitest";
import { handleSentenceStructureAnalysis } from "../background/sentence-structure-handler.ts";
import { DEFAULT_CONFIG } from "../shared/types.ts";

const sentence = "Monogram launched the same day, promising a more visual AI.";
const analysis = {
  structure: "主语 + 谓语 + 时间状语 + 伴随状语",
  components: [
    { role: "subject" as const, label: "主语", text: "Monogram", meaning: "Monogram 公司" },
    { role: "predicate" as const, label: "谓语", text: "launched", meaning: "发布" },
  ],
  translation: "Monogram 在同一天发布，并承诺提供更具视觉表现力的 AI。",
};

describe("handleSentenceStructureAnalysis", () => {
  it("没有 API Key 时返回标准原因且不调用 AI", async () => {
    let calls = 0;
    const response = await handleSentenceStructureAnalysis(sentence, DEFAULT_CONFIG, async () => {
      calls += 1;
      return analysis;
    });

    expect(response).toEqual({ ok: false, reason: "no_api_key" });
    expect(calls).toBe(0);
  });

  it("拒绝明显无效的分析文本", async () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.llm.providers.gemini.apiKey = "test-key";

    await expect(handleSentenceStructureAnalysis("hello", config, async () => analysis))
      .resolves.toEqual({ ok: false, reason: "invalid_sentence" });
  });

  it("成功时返回结构化分析", async () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.llm.providers.gemini.apiKey = "test-key";

    await expect(handleSentenceStructureAnalysis(sentence, config, async (input, llm) => {
      expect(input).toBe(sentence);
      expect(llm.apiKey).toBe("test-key");
      return analysis;
    })).resolves.toEqual({ ok: true, analysis });
  });

  it("AI 异常时隐藏供应商错误", async () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.llm.providers.gemini.apiKey = "test-key";

    await expect(handleSentenceStructureAnalysis(sentence, config, async () => {
      throw new Error("secret provider response");
    })).resolves.toEqual({ ok: false, reason: "request_failed" });
  });
});
