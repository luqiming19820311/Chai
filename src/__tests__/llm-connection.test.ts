import { describe, expect, it, vi } from "vitest";
import { testLLMConnection } from "../shared/llm-connection.ts";
import type { LLMConfig } from "../shared/types.ts";

describe("testLLMConnection", () => {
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
      .rejects.toThrow("连接测试失败（HTTP 429）");
  });
});
