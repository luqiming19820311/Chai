import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const RUNTIME_FILES = [
  "manifest.json",
  "popup.html",
  "options.html",
  "popup.css",
  "options.css",
  "src/popup/index.ts",
  "src/popup/model.ts",
  "src/options/constants.ts",
  "src/options/components/NavBar.tsx",
  "src/options/components/OnboardingBanner.tsx",
  "src/content/index.ts",
  "src/content/word-tooltip-view.ts",
  "src/content/word-tooltip-styles.ts",
  "scripts/generate-icons.mjs",
] as const;

const runtimeSource = RUNTIME_FILES
  .map((file) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"))
  .join("\n");

describe("拆 brand and green theme", () => {
  it("removes the legacy brand from runtime UI", () => {
    const legacyBrandCharacter = String.fromCodePoint(0x63b0);
    expect(runtimeSource).not.toContain(legacyBrandCharacter);
    expect(runtimeSource).toContain("拆");
  });

  it("removes the legacy red palette from every runtime surface", () => {
    expect(runtimeSource).not.toMatch(
      /#(?:ef4444|f87171|fca5a5|fb5c69|d83e49|cf2027|ef535a|b91c22)|rgba\(\s*(?:239\s*,\s*68\s*,\s*68|248\s*,\s*113\s*,\s*113|207\s*,\s*32\s*,\s*39|239\s*,\s*83\s*,\s*90)/i,
    );
  });
});
