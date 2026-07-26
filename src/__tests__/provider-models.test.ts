import { describe, expect, it, vi } from "vitest";
import {
  buildModelListRequest,
  fetchProviderModels,
  loadProviderModelCatalog,
  mergeModelOptions,
  parseProviderModels,
  saveProviderModelCatalog,
  selectAvailableModel,
  updateModelCatalog,
  type ProviderModelCatalog,
  type ProviderModelCatalogStorage,
} from "../shared/provider-models.ts";

class MemoryCatalogStorage implements ProviderModelCatalogStorage {
  constructor(private data: Record<string, unknown> = {}) {}

  async get(key: string): Promise<Record<string, unknown>> {
    return { [key]: this.data[key] };
  }

  async set(items: Record<string, unknown>): Promise<void> {
    this.data = { ...this.data, ...items };
  }
}

describe("provider model catalog", () => {
  it.each([
    ["chatgpt", "https://api.openai.com/v1/models"],
    ["deepseek", "https://api.deepseek.com/models"],
    ["qwen", "https://dashscope.aliyuncs.com/compatible-mode/v1/models"],
    ["kimi", "https://api.moonshot.cn/v1/models"],
    ["minimax", "https://api.minimaxi.com/v1/models"],
    ["minimax_coding", "https://api.minimaxi.com/v1/models"],
    ["mimo", "https://api.xiaomimimo.com/v1/models"],
    ["mimo_coding", "https://token-plan-cn.xiaomimimo.com/v1/models"],
    ["glm", "https://open.bigmodel.cn/api/paas/v4/models"],
    ["glm_coding", "https://open.bigmodel.cn/api/coding/paas/v4/models"],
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
    ["minimax", ["MiniMax-M2.7", "MiniMax-M2.7-highspeed", "speech-2.8-hd"], ["MiniMax-M2.7", "MiniMax-M2.7-highspeed"]],
    ["minimax_coding", ["MiniMax-M2.7", "MiniMax-M2.7-highspeed", "image-01"], ["MiniMax-M2.7", "MiniMax-M2.7-highspeed"]],
    ["mimo", ["mimo-v2.5", "mimo-v2.5-pro", "mimo-v2.5-asr", "mimo-v2.5-tts"], ["mimo-v2.5", "mimo-v2.5-pro"]],
    ["mimo_coding", ["mimo-v2.5", "mimo-v2.5-pro", "mimo-v2.5-tts-voiceclone"], ["mimo-v2.5", "mimo-v2.5-pro"]],
    ["glm", ["glm-5.2", "glm-4.7", "glm-4.6v", "embedding-3"], ["glm-5.2", "glm-4.7"]],
    ["glm_coding", ["GLM-5.1", "GLM-4.7", "GLM-4.6V", "cogview-4"], ["GLM-5.1", "GLM-4.7"]],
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

  it("keeps a dynamically selected model visible after the settings page remounts", () => {
    expect(mergeModelOptions("deepseek-v4-flash", ["deepseek-chat", "deepseek-reasoner"]))
      .toEqual(["deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"]);
  });

  it("keeps the full fetched catalog available across settings page remounts", () => {
    const catalog = {
      gemini: ["gemini-default"],
      chatgpt: ["gpt-default"],
      deepseek: ["deepseek-chat"],
      qwen: ["qwen-default"],
      kimi: ["kimi-default"],
      kimi_coding: ["kimi-for-coding"],
      minimax: ["MiniMax-M2.7"],
      minimax_coding: ["MiniMax-M2.7"],
      mimo: ["mimo-v2.5"],
      mimo_coding: ["mimo-v2.5"],
      glm: ["glm-5.2"],
      glm_coding: ["GLM-4.7"],
    };

    const updated = updateModelCatalog(
      catalog,
      "deepseek",
      ["deepseek-v4-flash", "deepseek-v4-pro"],
    );

    expect(updated.deepseek).toEqual(["deepseek-v4-flash", "deepseek-v4-pro"]);
    expect(updated.qwen).toBe(catalog.qwen);
  });

  it("restores the full fetched catalog after the settings page runtime is recreated", async () => {
    const defaults = {
      gemini: ["gemini-default"],
      chatgpt: ["gpt-default"],
      deepseek: ["deepseek-chat"],
      qwen: ["qwen-default"],
      kimi: ["kimi-default"],
      kimi_coding: ["kimi-for-coding"],
      minimax: ["MiniMax-M2.7"],
      minimax_coding: ["MiniMax-M2.7"],
      mimo: ["mimo-v2.5"],
      mimo_coding: ["mimo-v2.5"],
      glm: ["glm-5.2"],
      glm_coding: ["GLM-4.7"],
    } satisfies ProviderModelCatalog;
    const fetched = updateModelCatalog(
      defaults,
      "glm_coding",
      ["glm-4.5", "glm-4.5-air", "glm-4.6", "glm-4.7", "glm-5", "glm-5-turbo"],
    );
    const storage = new MemoryCatalogStorage();

    await saveProviderModelCatalog(storage, fetched);
    const restored = await loadProviderModelCatalog(storage, defaults);

    expect(restored.glm_coding).toEqual([
      "glm-4.5",
      "glm-4.5-air",
      "glm-4.6",
      "glm-4.7",
      "glm-5",
      "glm-5-turbo",
    ]);
    expect(restored.deepseek).toEqual(["deepseek-chat"]);
  });

  it("rejects provider failures without leaking the response body", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("secret upstream details", { status: 401 }));

    await expect(fetchProviderModels("deepseek", "bad-key", fetcher)).rejects.toThrow("API Key 无效");
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("reports an unavailable subscription without leaking the response body", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("secret subscription details", { status: 402 }));

    await expect(fetchProviderModels("mimo_coding", "tp-key", fetcher))
      .rejects.toThrow("订阅状态不可用，请检查套餐是否有效");
  });
});
