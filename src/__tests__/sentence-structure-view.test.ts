import { describe, expect, it } from "vitest";
import {
  buildSentenceStructureMarkup,
  getSentenceStructureCacheKey,
  shouldApplySentenceStructure,
} from "../content/sentence-structure-view.ts";

const sentence = "Monogram launched the same day.";
const analysis = {
  structure: "主语 + 谓语 + 时间状语",
  components: [
    { role: "subject" as const, label: "主语", text: "<Monogram>", meaning: "Monogram 公司" },
    { role: "predicate" as const, label: "谓语", text: "launched", meaning: "<发布>" },
  ],
  translation: "Monogram 在同一天发布。<script>alert(1)</script>",
};

describe("buildSentenceStructureMarkup", () => {
  it("加载态显示原句和加载提示", () => {
    const html = buildSentenceStructureMarkup({ mode: "loading", sentence });

    expect(html).toContain(sentence);
    expect(html).toContain("正在分析句子结构");
  });

  it("成功态按顺序显示结构、成分和整句翻译并转义模型文本", () => {
    const html = buildSentenceStructureMarkup({ mode: "expanded", sentence, analysis });

    expect(html).toContain("句子结构");
    expect(html).toContain("主语 + 谓语 + 时间状语");
    expect(html).toContain("&lt;Monogram&gt;");
    expect(html).toContain("&lt;发布&gt;");
    expect(html).toContain("整句翻译");
    expect(html).not.toContain("<script>");
  });

  it("分别显示无 Key、无效句子和请求失败提示", () => {
    expect(buildSentenceStructureMarkup({ mode: "fallback", sentence, reason: "no_api_key" }))
      .toContain("请先在设置中配置 AI");
    expect(buildSentenceStructureMarkup({ mode: "fallback", sentence, reason: "invalid_sentence" }))
      .toContain("请选择一句完整的英文句子");
    expect(buildSentenceStructureMarkup({ mode: "fallback", sentence, reason: "request_failed" }))
      .toContain("句型分析暂时失败");
  });
});

describe("sentence structure view helpers", () => {
  it("缓存键规范化句子空白", () => {
    expect(getSentenceStructureCacheKey(" Monogram   launched. ")).toBe("Monogram launched.");
  });

  it("仅在请求和当前目标均未变化时采用响应", () => {
    const target = {} as HTMLElement;
    const other = {} as HTMLElement;
    expect(shouldApplySentenceStructure(2, 2, target, target)).toBe(true);
    expect(shouldApplySentenceStructure(3, 2, target, target)).toBe(false);
    expect(shouldApplySentenceStructure(2, 2, other, target)).toBe(false);
  });
});
