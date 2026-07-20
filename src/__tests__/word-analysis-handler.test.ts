import { describe, expect, it } from "vitest";
import { handleWordAnalysis } from "../background/word-analysis-handler.ts";
import { DEFAULT_CONFIG } from "../shared/types.ts";

const request = {
  word: "constellation",
  lemma: "constellation",
  definition: "n. 星座；群；一批",
  sentence: "Our satellite constellation represents a step forward.",
};

describe("handleWordAnalysis", () => {
  it("没有当前 Provider API Key 时返回标准降级原因且不调用 AI", async () => {
    let calls = 0;
    const response = await handleWordAnalysis(request, DEFAULT_CONFIG, async () => {
      calls += 1;
      return "不应调用";
    });

    expect(response).toEqual({ ok: false, reason: "no_api_key" });
    expect(calls).toBe(0);
  });

  it("成功时只返回纯文本讲解", async () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.llm.providers.gemini.apiKey = "test-key";

    await expect(handleWordAnalysis(request, config, async (input, llm) => {
      expect(input).toEqual(request);
      expect(llm.apiKey).toBe("test-key");
      return "语境化讲解。";
    })).resolves.toEqual({ ok: true, explanation: "语境化讲解。" });
  });

  it("AI 异常时隐藏供应商错误并返回标准失败原因", async () => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.llm.providers.gemini.apiKey = "test-key";

    await expect(handleWordAnalysis(request, config, async () => {
      throw new Error("secret provider response");
    })).resolves.toEqual({ ok: false, reason: "request_failed" });
  });

  it.each([
    ["模型请求超时，请重试", "timeout"],
    ["单词讲解请求失败 (401)", "permission_error"],
    ["单词讲解请求失败 (403)", "permission_error"],
    ["单词讲解请求失败 (402)", "quota_error"],
    ["单词讲解请求失败 (429)", "quota_error"],
    ["单词讲解请求失败 (404)", "model_error"],
    ["单词讲解 JSON 格式无效", "invalid_response"],
    ["OpenAI 返回了空响应", "invalid_response"],
  ] as const)("安全分类 AI 错误 %s", async (message, reason) => {
    const config = structuredClone(DEFAULT_CONFIG);
    config.llm.providers.gemini.apiKey = "test-key";

    await expect(handleWordAnalysis(request, config, async () => {
      throw new Error(message);
    })).resolves.toEqual({ ok: false, reason });
  });
});
