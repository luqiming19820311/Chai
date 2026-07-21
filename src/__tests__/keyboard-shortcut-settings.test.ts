import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KeyboardShortcutSettings } from "../options/components/KeyboardShortcutSettings.tsx";

const wordShortcut = {
  code: "KeyD",
  ctrl: false,
  alt: false,
  shift: true,
  meta: true,
};

describe("KeyboardShortcutSettings", () => {
  it("renders two accessible shortcut recorders below one labelled section", () => {
    const html = renderToStaticMarkup(
      React.createElement(KeyboardShortcutSettings, {
        settings: { analyzeWord: wordShortcut, analyzeSentence: null },
        loading: false,
        onSave: async () => {},
        platform: "MacIntel",
      }),
    );

    expect(html).toContain("快捷键设置");
    expect(html).toContain("拆词");
    expect(html).toContain("句型分析");
    expect(html).toContain("⌘⇧D");
    expect(html).toContain("点击设置");
    expect(html).toContain('data-shortcut-action="analyzeWord"');
    expect(html).toContain('data-shortcut-action="analyzeSentence"');
    expect(html).toContain('aria-label="设置拆词快捷键"');
    expect(html).toContain("先悬停生词显示浮层");
  });

  it("disables both recorders while settings are loading", () => {
    const html = renderToStaticMarkup(
      React.createElement(KeyboardShortcutSettings, {
        settings: { analyzeWord: null, analyzeSentence: null },
        loading: true,
        onSave: async () => {},
      }),
    );

    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
});
