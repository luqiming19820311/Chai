import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, normalizeConfig } from "../shared/types.ts";
import {
  LOCAL_API_KEYS_KEY,
  loadStoredConfig,
  saveStoredConfig,
  type StorageAreaLike,
} from "../shared/config-storage.ts";

class MemoryStorage implements StorageAreaLike {
  data: Record<string, unknown>;

  constructor(initial: Record<string, unknown> = {}) {
    this.data = { ...initial };
  }

  async get(keys: string | string[]): Promise<Record<string, unknown>> {
    const list = Array.isArray(keys) ? keys : [keys];
    return Object.fromEntries(list.filter(key => key in this.data).map(key => [key, this.data[key]]));
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.data, items);
  }
}

describe("config storage", () => {
  it("defaults to globally enabled and 尽量标注", () => {
    const config = normalizeConfig(undefined);
    expect(config.globalEnabled).toBe(true);
    expect(config.vocabLevel).toBe("all");
  });

  it("normalizes invalid vocabulary levels without changing valid preferences", () => {
    const invalid = normalizeConfig({ vocabLevel: "invalid" as never, globalEnabled: false });
    const valid = normalizeConfig({ vocabLevel: "cet6", globalEnabled: false });

    expect(invalid.vocabLevel).toBe("all");
    expect(invalid.globalEnabled).toBe(false);
    expect(valid.vocabLevel).toBe("cet6");
  });

  it("stores API keys locally and strips them from sync storage", async () => {
    const sync = new MemoryStorage();
    const local = new MemoryStorage();
    const config = normalizeConfig(undefined);
    config.llm.providers.deepseek.apiKey = "secret-key";

    await saveStoredConfig(sync, local, config);

    const synced = sync.data.llm as typeof config.llm;
    expect(synced.providers.deepseek.apiKey).toBe("");
    expect(local.data[LOCAL_API_KEYS_KEY]).toEqual({ deepseek: "secret-key" });
  });

  it("stores regular and subscription credentials independently", async () => {
    const sync = new MemoryStorage();
    const local = new MemoryStorage();
    const config = normalizeConfig(undefined);
    config.llm.providers.minimax.apiKey = "regular-key";
    config.llm.providers.minimax_coding.apiKey = "sk-cp-key";
    config.llm.providers.mimo.apiKey = "sk-mimo-key";
    config.llm.providers.mimo_coding.apiKey = "tp-mimo-key";
    config.llm.providers.glm.apiKey = "glm-regular-key";
    config.llm.providers.glm_coding.apiKey = "glm-coding-key";

    await saveStoredConfig(sync, local, config);

    const synced = sync.data.llm as typeof config.llm;
    expect(synced.providers.minimax.apiKey).toBe("");
    expect(synced.providers.minimax_coding.apiKey).toBe("");
    expect(synced.providers.mimo.apiKey).toBe("");
    expect(synced.providers.mimo_coding.apiKey).toBe("");
    expect(synced.providers.glm.apiKey).toBe("");
    expect(synced.providers.glm_coding.apiKey).toBe("");
    expect(local.data[LOCAL_API_KEYS_KEY]).toEqual({
      minimax: "regular-key",
      minimax_coding: "sk-cp-key",
      mimo: "sk-mimo-key",
      mimo_coding: "tp-mimo-key",
      glm: "glm-regular-key",
      glm_coding: "glm-coding-key",
    });
  });

  it("fills new providers when loading a five-provider configuration", () => {
    const legacy = normalizeConfig(undefined);
    const oldProviders = Object.fromEntries(
      Object.entries(legacy.llm.providers).filter(([key]) =>
        ["gemini", "chatgpt", "deepseek", "qwen", "kimi"].includes(key)),
    );

    const normalized = normalizeConfig({
      llm: { activeProvider: "kimi", providers: oldProviders } as never,
    });

    expect(normalized.llm.providers.kimi_coding.model).toBe("kimi-for-coding");
    expect(normalized.llm.providers.minimax.model).toBe("MiniMax-M2.7");
    expect(normalized.llm.providers.minimax_coding.apiKey).toBe("");
    expect(normalized.llm.providers.mimo.model).toBe("mimo-v2.5");
    expect(normalized.llm.providers.mimo_coding.apiKey).toBe("");
    expect(normalized.llm.providers.glm.model).toBe("glm-5.2");
    expect(normalized.llm.providers.glm_coding.model).toBe("GLM-4.7");
  });

  it("migrates legacy synced API keys to local storage", async () => {
    const legacy = normalizeConfig(undefined);
    legacy.llm.providers.gemini.apiKey = "legacy-key";
    const sync = new MemoryStorage({ ...DEFAULT_CONFIG, llm: legacy.llm });
    const local = new MemoryStorage();

    const loaded = await loadStoredConfig(sync, local);

    expect(loaded.llm.providers.gemini.apiKey).toBe("legacy-key");
    expect(local.data[LOCAL_API_KEYS_KEY]).toEqual({ gemini: "legacy-key" });
    const synced = sync.data.llm as typeof loaded.llm;
    expect(synced.providers.gemini.apiKey).toBe("");
  });

  it("merges local credentials with synced preferences", async () => {
    const sync = new MemoryStorage({
      sensitivity: 1,
      llm: {
        ...DEFAULT_CONFIG.llm,
        activeProvider: "qwen",
      },
    });
    const local = new MemoryStorage({
      [LOCAL_API_KEYS_KEY]: { qwen: "local-key" },
    });

    const loaded = await loadStoredConfig(sync, local);

    expect(loaded.sensitivity).toBe(1);
    expect(loaded.llm.activeProvider).toBe("qwen");
    expect(loaded.llm.providers.qwen.apiKey).toBe("local-key");
  });
});
