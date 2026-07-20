import { describe, expect, it, vi } from "vitest";
import { testLLMConnection } from "../shared/llm-connection.ts";
import type { LLMConfig } from "../shared/types.ts";

describe("testLLMConnection", () => {
  it.each([
    ["kimi_coding", "https://api.kimi.com/coding/v1/chat/completions", "kimi-for-coding"],
    ["minimax", "https://api.minimaxi.com/v1/chat/completions", "MiniMax-M2.7"],
    ["minimax_coding", "https://api.minimaxi.com/v1/chat/completions", "MiniMax-M2.7"],
    ["mimo", "https://api.xiaomimimo.com/v1/chat/completions", "mimo-v2.5"],
    ["mimo_coding", "https://token-plan-cn.xiaomimimo.com/v1/chat/completions", "mimo-v2.5"],
    ["glm", "https://open.bigmodel.cn/api/paas/v4/chat/completions", "glm-5.2"],
    ["glm_coding", "https://open.bigmodel.cn/api/coding/paas/v4/chat/completions", "GLM-4.7"],
  ] as const)("uses the %s domestic OpenAI-compatible endpoint", async (provider, url, model) => {
    const isGlm = provider === "glm" || provider === "glm_coding";
    const response = isGlm
      ? { choices: [{ message: { content: '{"ok":true}' } }] }
      : {};
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }));
    const config: LLMConfig = {
      format: "openai-compatible",
      apiKey: "secret-key",
      baseUrl: url.replace(/\/(?:v1\/)?chat\/completions$/, ""),
      model,
    };

    await testLLMConnection(provider, config, fetcher);

    expect(fetcher.mock.calls[0]?.[0]).toBe(url);
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer secret-key",
    });
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe(model);
    if (isGlm) {
      expect(body.messages).toEqual([{ role: "user", content: 'Return exactly {"ok":true} as valid JSON.' }]);
      expect(body.response_format).toEqual({ type: "json_object" });
      expect(body.thinking).toEqual({ type: "disabled" });
    }
  });

  it("rejects a GLM connection response that is not valid structured JSON", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: "OK" } }],
    }), { status: 200 }));
    const config: LLMConfig = {
      format: "openai-compatible",
      apiKey: "secret-key",
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
      model: "glm-5.2",
    };

    await expect(testLLMConnection("glm", config, fetcher))
      .rejects.toThrow("连接测试返回格式无效");
  });

  it("uses a tiny non-thinking request for DeepSeek", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    const config: LLMConfig = {
      format: "openai-compatible",
      apiKey: "secret-key",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-v4-flash",
    };

    await testLLMConnection("deepseek", config, fetcher);

    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.messages).toEqual([{ role: "user", content: "Reply with OK." }]);
    expect(body.max_tokens).toBe(8);
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.response_format).toBeUndefined();
  });

  it("reports a failed generation probe without exposing the response body", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response("private upstream details", { status: 429 }),
    );
    const config: LLMConfig = {
      format: "openai-compatible",
      apiKey: "secret-key",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-v4-flash",
    };

    await expect(testLLMConnection("deepseek", config, fetcher))
      .rejects.toThrow("套餐额度不足或请求过于频繁，请稍后重试");
  });

  it.each([
    [401, "API Key 无效或无模型权限"],
    [402, "订阅状态不可用，请检查套餐是否有效"],
    [403, "API Key 无效或无模型权限"],
    [404, "模型或接口地址不存在"],
    [429, "套餐额度不足或请求过于频繁，请稍后重试"],
  ])("maps HTTP %s without exposing upstream details", async (status, message) => {
    const fetcher = vi.fn().mockResolvedValue(new Response("private upstream details", { status }));
    const config: LLMConfig = {
      format: "openai-compatible",
      apiKey: "secret-key",
      baseUrl: "https://api.minimaxi.com",
      model: "MiniMax-M2.7",
    };

    await expect(testLLMConnection("minimax_coding", config, fetcher))
      .rejects.toThrow(message);
  });
});
