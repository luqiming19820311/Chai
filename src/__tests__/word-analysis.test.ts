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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildWordAnalysisPrompt", () => {
  it("包含词形、原形、离线释义和当前句子", () => {
    const prompt = buildWordAnalysisPrompt(input);

    expect(prompt).toContain("constellation");
    expect(prompt).toContain("n. 星座；群；一批");
    expect(prompt).toContain(input.sentence);
  });

  it("要求输出当前语境优先的 3–5 句中文短讲解", () => {
    const prompt = buildWordAnalysisPrompt(input);

    expect(prompt).toContain("3–5 句");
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
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"explanation":"Gemini 讲解。"}' }] } }],
    }), { status: 200 })));

    await expect(analyzeWord(input, geminiConfig)).resolves.toBe("Gemini 讲解。");
  });

  it("解析 OpenAI-compatible 响应", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"explanation":"OpenAI 讲解。"}' } }],
    }), { status: 200 })));

    await expect(analyzeWord(input, openaiConfig)).resolves.toBe("OpenAI 讲解。");
  });

  it("对空响应和 HTTP 失败抛出标准错误", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 })));
    await expect(analyzeWord(input, geminiConfig)).rejects.toThrow("空响应");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("denied", { status: 429 })));
    await expect(analyzeWord(input, openaiConfig)).rejects.toThrow("单词讲解请求失败 (429)");
  });
});
