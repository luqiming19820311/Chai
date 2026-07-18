import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppearanceSettings } from "../options/components/AppearanceSettings.tsx";

describe("AppearanceSettings", () => {
  it("renders all appearance modes as an accessible radio group", () => {
    const html = renderToStaticMarkup(
      React.createElement(AppearanceSettings, {
        appearance: "light",
        onAppearanceChange: () => {},
      }),
    );

    expect(html).toContain("外观");
    expect(html).toContain("跟随系统");
    expect(html).toContain("浅色");
    expect(html).toContain("深色");
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html).toContain('data-appearance="light"');
    expect(html).toContain('aria-checked="true"');
  });
});
