import { describe, expect, it } from "vitest";
import {
  buildWordTooltipMarkup,
  getVocabExplanationForSave,
  getWordExplanationCacheKey,
  isTooltipActionTarget,
  shouldScheduleTooltipHide,
  shouldApplyWordExplanation,
} from "../content/word-tooltip-view.ts";

const baseView = {
  displayedWord: "constellation",
  phonetic: "ˌkɒnstəˈleɪʃən",
  definition: "n. 星座；群；一批",
  audioUrl: "chrome-extension://test/volume.svg",
  added: false,
} as const;

describe("buildWordTooltipMarkup", () => {
  it("收起态显示拆词、生词和掌握按钮，不显示讲解区", () => {
    const html = buildWordTooltipMarkup({ ...baseView, mode: "collapsed" });

    expect(html).toContain("拆词");
    expect(html).toContain("句型分析");
    expect(html.indexOf("拆词")).toBeLessThan(html.indexOf("句型分析"));
    expect(html).toContain("+ 生词");
    expect(html).toContain("掌握了");
    expect(html).not.toContain("enlearn-tooltip-status");
    expect(html).not.toContain("check.svg");
    expect(html).not.toContain("enlearn-tooltip-explanation");
  });

  it("句型面板展开时保留顶部信息并把操作按钮放到底部", () => {
    const html = buildWordTooltipMarkup({
      ...baseView,
      mode: "collapsed",
      sentencePanel: { mode: "loading", sentence: "A selected English sentence works." },
    });

    expect(html).toContain("constellation");
    expect(html).toContain("正在分析句子结构");
    expect(html.indexOf("enlearn-sentence-structure-panel"))
      .toBeLessThan(html.indexOf("enlearn-tooltip-actions"));
  });

  it("加载态保留顶部信息并显示加载提示", () => {
    const html = buildWordTooltipMarkup({ ...baseView, mode: "loading" });

    expect(html).toContain("constellation");
    expect(html).toContain("正在拆开这个词");
    expect(html).toContain("收起");
  });

  it("成功态转义 AI 文本并把操作按钮放到底部", () => {
    const html = buildWordTooltipMarkup({
      ...baseView,
      mode: "expanded",
      explanation: '<img src=x onerror="alert(1)"> 语境讲解',
    });

    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; 语境讲解");
    expect(html).not.toContain("<img src=x");
    expect(html.indexOf("enlearn-tooltip-explanation")).toBeLessThan(html.indexOf("enlearn-tooltip-actions"));
  });

  it("无 Key 和请求失败分别显示离线降级提示", () => {
    const noKey = buildWordTooltipMarkup({ ...baseView, mode: "fallback", fallbackReason: "no_api_key" });
    const failed = buildWordTooltipMarkup({ ...baseView, mode: "fallback", fallbackReason: "request_failed" });

    expect(noKey).toContain("当前未配置 AI");
    expect(noKey).toContain("n. 星座；群；一批");
    expect(failed).toContain("深度讲解暂时加载失败");
  });

  it.each([
    ["timeout", "AI 响应超时"],
    ["permission_error", "API Key 或模型权限不可用"],
    ["quota_error", "套餐额度不足或请求过于频繁"],
    ["model_error", "当前模型不可用"],
    ["invalid_response", "AI 返回格式暂时无法识别"],
  ] as const)("显示安全的失败提示 %s", (fallbackReason, message) => {
    const html = buildWordTooltipMarkup({ ...baseView, mode: "fallback", fallbackReason });

    expect(html).toContain(message);
    expect(html).toContain("n. 星座；群；一批");
  });
});

describe("word tooltip request helpers", () => {
  it("把 Tooltip 按钮识别为需要取消隐藏计时的操作目标", () => {
    const buttonTarget = { closest: (selector: string) => selector === "button" ? {} : null } as Element;
    const textTarget = { closest: () => null } as unknown as Element;

    expect(isTooltipActionTarget(buttonTarget)).toBe(true);
    expect(isTooltipActionTarget(textTarget)).toBe(false);
  });

  it("仅收起态允许 hover 离开自动隐藏", () => {
    expect(shouldScheduleTooltipHide("collapsed", false)).toBe(true);
    expect(shouldScheduleTooltipHide("loading", false)).toBe(false);
    expect(shouldScheduleTooltipHide("expanded", false)).toBe(false);
    expect(shouldScheduleTooltipHide("fallback", false)).toBe(false);
    expect(shouldScheduleTooltipHide("collapsed", true)).toBe(false);
  });

  it("缓存键同时包含标准化单词和当前句子", () => {
    expect(getWordExplanationCacheKey(" Constellation ", "  A constellation.  "))
      .toBe("constellation\u0000A constellation.");
  });

  it("只有请求序号、单词和目标元素都未变化时采用异步结果", () => {
    const target = {} as HTMLElement;
    const otherTarget = {} as HTMLElement;

    expect(shouldApplyWordExplanation(3, 3, "word", "word", target, target)).toBe(true);
    expect(shouldApplyWordExplanation(4, 3, "word", "word", target, target)).toBe(false);
    expect(shouldApplyWordExplanation(3, 3, "other", "word", target, target)).toBe(false);
    expect(shouldApplyWordExplanation(3, 3, "word", "word", otherTarget, target)).toBe(false);
  });

  it("收藏当前单词时携带同一词句已成功返回的讲解，包括缓存命中", () => {
    const response = {
      word: "guest",
      sentence: "Guest codes expire at checkout.",
      text: "guest 在这里指临时访客。",
    };
    const cached = { ...response, text: "guest 的缓存语境讲解。" };

    expect(getVocabExplanationForSave(response, "guest", response.sentence))
      .toBe("guest 在这里指临时访客。");
    expect(getVocabExplanationForSave(cached, "guest", cached.sentence))
      .toBe("guest 的缓存语境讲解。");
  });

  it.each([
    [undefined, "guest", "Guest codes expire at checkout."],
    [{ word: "guest", sentence: "Guest codes expire at checkout.", text: "  " }, "guest", "Guest codes expire at checkout."],
    [{ word: "guest", sentence: "Guest codes expire at checkout.", text: "已成功讲解" }, "other", "Guest codes expire at checkout."],
    [{ word: "guest", sentence: "Guest codes expire at checkout.", text: "已成功讲解" }, "guest", "A different sentence."],
  ] as const)("失败、空白或切换词句时收藏不携带讲解", (response, word, sentence) => {
    expect(getVocabExplanationForSave(response, word, sentence)).toBeUndefined();
  });
});
