import { describe, expect, it } from "vitest";
import {
  deriveOnboardingMode,
  patchProviderConfig,
  selectActiveProvider,
  shouldAnalyzePending,
} from "../options/logic.ts";
import { DEFAULT_PROVIDERS } from "../shared/types.ts";

describe("deriveOnboardingMode", () => {
  it("keeps example mode when pending data exists without an API key", () => {
    expect(deriveOnboardingMode(false, 12, 0)).toBe("example");
  });

  it("shows pending data when an API key is available", () => {
    expect(deriveOnboardingMode(true, 12, 0)).toBe("pending");
  });

  it("shows real data after analysis", () => {
    expect(deriveOnboardingMode(true, 0, 3)).toBe("real");
  });
});

describe("shouldAnalyzePending", () => {
  it("never starts analysis without an API key", () => {
    expect(shouldAnalyzePending(false, false)).toBe(false);
  });

  it("starts analysis only outside example mode", () => {
    expect(shouldAnalyzePending(true, true)).toBe(false);
    expect(shouldAnalyzePending(true, false)).toBe(true);
  });
});

describe("selectActiveProvider", () => {
  it("uses the configured provider once config loading finishes", () => {
    expect(selectActiveProvider(false, "deepseek", "gemini")).toBe("deepseek");
  });

  it("preserves the current provider while config is loading", () => {
    expect(selectActiveProvider(true, "deepseek", "gemini")).toBe("gemini");
  });
});

describe("patchProviderConfig", () => {
  it("updates one provider without overwriting newer choices for other providers", () => {
    const providers = {
      ...DEFAULT_PROVIDERS,
      gemini: { apiKey: "", model: "gemini-current" },
      chatgpt: { apiKey: "", model: "gpt-current" },
      deepseek: { apiKey: "deepseek-key", model: "deepseek-chat" },
      qwen: { apiKey: "qwen-key", model: "qwen-new-choice" },
      kimi: { apiKey: "", model: "kimi-current" },
    };

    const updated = patchProviderConfig(providers, "deepseek", { model: "deepseek-v4-flash" });

    expect(updated.deepseek.model).toBe("deepseek-v4-flash");
    expect(updated.qwen.model).toBe("qwen-new-choice");
    expect(updated.qwen).toBe(providers.qwen);
  });
});
