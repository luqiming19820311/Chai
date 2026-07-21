import { afterEach, describe, expect, it, vi } from "vitest";
import {
  analyzeWord,
  buildWordAnalysisPrompt,
  parseWordAnalysisJson,
} from "../shared/word-analysis.ts";
import type { LLMConfig } from "../shared/types.ts";

const input = {
  word: "constellation",
  lemma: "constellation",
  definition: "n. 星座；群；一批",
  sentence: "Our satellite constellation represents a step forward.",
};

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

const glmConfig: LLMConfig = {
  format: "openai-compatible",
  apiKey: "glm-key",
  baseUrl: "https://open.bigmodel.cn/api/coding/paas/v4",
  model: "glm-4.5",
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

describe("buildWordAnalysisPrompt", () => {
  it("包含词形、原形、离线释义和当前句子", () => {
    const prompt = buildWordAnalysisPrompt(input);

    expect(prompt).toContain("constellation");
    expect(prompt).toContain("n. 星座；群；一批");
    expect(prompt).toContain(input.sentence);
  });

  it("要求输出当前语境优先的 2–3 句中文短讲解", () => {
    const prompt = buildWordAnalysisPrompt(input);

    expect(prompt).toContain("2–3 句");
    expect(prompt).toContain("当前句子中的具体含义");
    expect(prompt).toContain('"explanation"');
  });
});

describe("parseWordAnalysisJson", () => {
  it("解析纯 JSON 和 markdown fence", () => {
    expect(parseWordAnalysisJson('{"explanation":"语境化讲解。"}')).toBe("语境化讲解。");
    expect(parseWordAnalysisJson('```json\n{"explanation":"另一段讲解。"}\n```')).toBe("另一段讲解。");
  });

  it("拒绝非法 JSON、空对象和空讲解", () => {
    expect(() => parseWordAnalysisJson("not json")).toThrow("JSON 格式无效");
    expect(() => parseWordAnalysisJson("{}")).toThrow("讲解为空");
    expect(() => parseWordAnalysisJson('{"explanation":"   "}')).toThrow("讲解为空");
  });
});

describe("analyzeWord", () => {
  it("解析 Gemini 响应", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"explanation":"Gemini 讲解。"}' }] } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeWord(input, geminiConfig)).resolves.toBe("Gemini 讲解。");
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(String(init.body)).generationConfig.maxOutputTokens).toBe(320);
  });

  it("解析 OpenAI-compatible 响应", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"explanation":"OpenAI 讲解。"}' } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeWord(input, openaiConfig)).resolves.toBe("OpenAI 讲解。");
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).max_tokens).toBe(320);
  });

  it("GLM 拆词使用非思考模式和更充足的输出预算", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"explanation":"GLM 讲解。"}' } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeWord(input, glmConfig)).resolves.toBe("GLM 讲解。");
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.thinking).toEqual({ type: "disabled" });
    expect(body.max_tokens).toBe(1024);
  });

  it("Kimi for Coding 拆词为思考内容预留足够输出预算", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"explanation":"Kimi Coding 讲解。"}' } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);

    await expect(analyzeWord(input, kimiCodingConfig)).resolves.toBe("Kimi Coding 讲解。");
    const [, init] = fetcher.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body).not.toHaveProperty("temperature");
    expect(body.max_tokens).toBe(16_000);
  });

  it("GLM 拆词等待 25 秒后才报告超时", async () => {
    vi.useFakeTimers();
    let aborted = false;
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("aborted", "AbortError"));
      });
    })));

    let failure: unknown;
    const request = analyzeWord(input, glmConfig).catch((error: unknown) => {
      failure = error;
    });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(aborted).toBe(false);
    expect(failure).toBeUndefined();
    await vi.advanceTimersByTimeAsync(10_000);
    await request;
    expect(aborted).toBe(true);
    expect(failure).toEqual(new Error("模型请求超时，请重试"));
  });

  it("Kimi for Coding 拆词等待 60 秒后才报告超时", async () => {
    vi.useFakeTimers();
    let aborted = false;
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("aborted", "AbortError"));
      });
    })));

    let failure: unknown;
    const request = analyzeWord(input, kimiCodingConfig).catch((error: unknown) => {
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
    await expect(analyzeWord(input, geminiConfig)).rejects.toThrow("空响应");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("denied", { status: 429 })));
    await expect(analyzeWord(input, openaiConfig)).rejects.toThrow("单词讲解请求失败 (429)");
  });

  it("切换分析目标时允许调用方中止请求", async () => {
    const caller = new AbortController();
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })));

    const request = analyzeWord(input, openaiConfig, caller.signal);
    caller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });
});
