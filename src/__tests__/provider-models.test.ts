import { describe, expect, it, vi } from "vitest";
import {
  buildModelListRequest,
  fetchProviderModels,
  parseProviderModels,
  selectAvailableModel,
} from "../shared/provider-models.ts";

describe("provider model catalog", () => {
  it.each([
    ["chatgpt", "https://api.openai.com/v1/models"],
    ["deepseek", "https://api.deepseek.com/models"],
    ["qwen", "https://dashscope.aliyuncs.com/compatible-mode/v1/models"],
    ["kimi", "https://api.moonshot.cn/v1/models"],
  ] as const)("builds the %s model-list request", (provider, expectedUrl) => {
    const request = buildModelListRequest(provider, "secret-key");

    expect(request.url).toBe(expectedUrl);
    expect(request.headers.Authorization).toBe("Bearer secret-key");
  });

  it("sends the Gemini key in a header instead of the URL", () => {
    const request = buildModelListRequest("gemini", "gemini-key");

    expect(request.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    );
    expect(request.url).not.toContain("gemini-key");
    expect(request.headers["x-goog-api-key"]).toBe("gemini-key");
  });

  it("keeps only Gemini models that can generate text", () => {
    const models = parseProviderModels("gemini", {
      models: [
        { name: "models/gemini-3.5-flash", supportedGenerationMethods: ["generateContent"] },
        { name: "models/gemini-embedding-2", supportedGenerationMethods: ["embedContent"] },
        { name: "models/gemini-3.1-flash-tts-preview", supportedGenerationMethods: ["generateContent"] },
      ],
    });

    expect(models).toEqual(["gemini-3.5-flash"]);
  });

  it.each([
    ["chatgpt", ["gpt-5.6", "gpt-realtime-2", "text-embedding-3-large", "o4-mini"], ["gpt-5.6", "o4-mini"]],
    ["deepseek", ["deepseek-v4-flash", "deepseek-v4-pro", "embedding-model"], ["deepseek-v4-flash", "deepseek-v4-pro"]],
    ["qwen", ["qwen3.7-max", "qwen-image", "deepseek-v4-pro"], ["qwen3.7-max"]],
    ["kimi", ["kimi-k3", "moonshot-v1-8k", "other-model"], ["kimi-k3", "moonshot-v1-8k"]],
  ] as const)("filters %s chat models", (provider, ids, expected) => {
    expect(parseProviderModels(provider, { data: ids.map(id => ({ id })) })).toEqual(expected);
  });

  it("deduplicates model identifiers without reordering the provider response", () => {
    expect(parseProviderModels("deepseek", {
      data: [{ id: "deepseek-v4-flash" }, { id: "deepseek-v4-flash" }, { id: "deepseek-v4-pro" }],
    })).toEqual(["deepseek-v4-flash", "deepseek-v4-pro"]);
  });

  it("uses a newly available model when the stored model disappeared", () => {
    expect(selectAvailableModel("deepseek-chat", ["deepseek-v4-flash", "deepseek-v4-pro"]))
      .toBe("deepseek-v4-flash");
    expect(selectAvailableModel("deepseek-v4-pro", ["deepseek-v4-flash", "deepseek-v4-pro"]))
      .toBe("deepseek-v4-pro");
  });

  it("rejects provider failures without leaking the response body", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("secret upstream details", { status: 401 }));

    await expect(fetchProviderModels("deepseek", "bad-key", fetcher)).rejects.toThrow("API Key 无效");
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
