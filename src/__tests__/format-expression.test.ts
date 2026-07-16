import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatExpression } from "../options/format-expression.ts";

describe("formatExpression", () => {
  it("renders supported bold markers and line breaks", () => {
    const html = renderToStaticMarkup(
      createElement("div", null, formatExpression("Use **the pattern**\nThen practise.")),
    );

    expect(html).toContain("<strong>the pattern</strong><br/>Then practise.");
  });

  it("keeps untrusted HTML as escaped text", () => {
    const html = renderToStaticMarkup(
      createElement("div", null, formatExpression('<img src=x onerror="alert(1)"> **safe**')),
    );

    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).toContain("<strong>safe</strong>");
  });
});
