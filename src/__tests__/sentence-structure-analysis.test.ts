import { afterEach, describe, expect, it, vi } from "vitest";
import {
  analyzeSentenceStructure,
  buildSentenceStructurePrompt,
  parseSentenceStructureJson,
} from "../shared/sentence-structure-analysis.ts";
import type { LLMConfig } from "../shared/types.ts";

const sentence = "Coincidentally, Monogram launched the same day, promising a more visual AI.";

const validJson = JSON.stringify({
  structure: "状语 + 主语 + 谓语 + 时间状语 + 伴随状语",
  components: [
    { role: "adverbial", label: "句首状语", text: "Coincidentally", meaning: "巧合的是" },
    { role: "subject", label: "主语", text: "Monogram", meaning: "Monogram 公司" },
    { role: "predicate", label: "谓语", text: "launched", meaning: "推出了产品" },
  ],
  translation: "巧合的是，Monogram 在同一天发布，并承诺提供更具视觉表现力的 AI。",
});

const geminiConfig: LLMConfig = {
  format: "gemini",
  apiKey: "test-key",
  baseUrl: "",
  model: "gemini-test",
};

const openaiConfig: LLMConfig = {
  format: "openai-compatible",
  apiKey: "test-key",
  baseUrl: "https://api.example.com",
  model: "openai-test",
};

const kimiCodingConfig: LLMConfig = {
  format: "openai-compatible",
  apiKey: "kimi-code-key",
  baseUrl: "https://api.kimi.com/coding",
  model: "kimi-for-coding",
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("buildSentenceStructurePrompt", () => {
  it("要求动态语法成分、逐项语境义和严格 JSON", () => {
    const prompt = buildSentenceStructurePrompt(sentence);

    expect(prompt).toContain(sentence);
    expect(prompt).toContain("subject | predicate | object | complement | attribute | adverbial | clause | other");
    expect(prompt).toContain("只返回句中实际存在的成分");
    expect(prompt).toContain('"translation"');
    expect(prompt).toContain("valid JSON only");
  });
});

describe("parseSentenceStructureJson", () => {
  it("解析纯 JSON 和 markdown fence", () => {
    expect(parseSentenceStructureJson(validJson).components[0].role).toBe("adverbial");
    expect(parseSentenceStructureJson("```json\n" + validJson + "\n```").translation).toContain("Monogram");
  });

  it("把未知角色收敛为 other", () => {
    const raw = JSON.stringify({
      structure: "独立成分",
      components: [{ role: "interjection", label: "独立成分", text: "Well", meaning: "那么" }],
      translation: "那么。",
    });

    expect(parseSentenceStructureJson(raw).components[0].role).toBe("other");
  });

  it("拒绝非法 JSON、空结构和无有效成分", () => {
    expect(() => parseSentenceStructureJson("not json")).toThrow("JSON 格式无效");
    expect(() => parseSentenceStructureJson('{"structure":"","components":[],"translation":"译文"}'))
      .toThrow("句型分析结果不完整");
    expect(() => parseSentenceStructureJson('{"structure":"主谓","components":[],"translation":"译文"}'))
      .toThrow("句型分析结果不完整");
  });
});

describe("analyzeSentenceStructure", () => {
  it("解析 Gemini 响应", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: validJson }] } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeSentenceStructure(sentence, geminiConfig))
      .resolves.toMatchObject({ structure: expect.stringContaining("主语") });
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(String(init.body)).generationConfig.maxOutputTokens).toBe(900);
  });

  it("解析 OpenAI-compatible 响应", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: validJson } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeSentenceStructure(sentence, openaiConfig))
      .resolves.toMatchObject({ translation: expect.stringContaining("Monogram") });
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).max_tokens).toBe(900);
  });

  it("Kimi for Coding 句型分析为思考内容预留足够输出预算", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: validJson } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeSentenceStructure(sentence, kimiCodingConfig))
      .resolves.toMatchObject({ translation: expect.stringContaining("Monogram") });
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body).not.toHaveProperty("temperature");
    expect(body.max_tokens).toBe(16_000);
  });

  it("Kimi for Coding 句型分析等待 60 秒后才报告超时", async () => {
    vi.useFakeTimers();
    let aborted = false;
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("aborted", "AbortError"));
      });
    })));

    let failure: unknown;
    const request = analyzeSentenceStructure(sentence, kimiCodingConfig).catch((error: unknown) => {
      failure = error;
    });
    await vi.advanceTimersByTimeAsync(25_000);
    expect(aborted).toBe(false);
    expect(failure).toBeUndefined();
    await vi.advanceTimersByTimeAsync(35_000);
    await request;
    expect(aborted).toBe(true);
    expect(failure).toEqual(new Error("模型请求超时，请重试"));
  });

  it("对空响应和 HTTP 失败抛出标准错误", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 })));
    await expect(analyzeSentenceStructure(sentence, geminiConfig)).rejects.toThrow("空响应");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("denied", { status: 429 })));
    await expect(analyzeSentenceStructure(sentence, openaiConfig)).rejects.toThrow("句型分析请求失败 (429)");
  });

  it("切换分析目标时允许调用方中止请求", async () => {
    const caller = new AbortController();
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })));

    const request = analyzeSentenceStructure(sentence, openaiConfig, caller.signal);
    caller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });
});
