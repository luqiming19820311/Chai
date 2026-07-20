/** LLM Provider registry and storage configuration. */

export interface LLMConfig {
  format: "gemini" | "openai-compatible";
  apiKey: string;
  baseUrl: string;
  model: string;
}

export const PROVIDER_KEYS = [
  "gemini",
  "chatgpt",
  "deepseek",
  "qwen",
  "kimi",
  "glm",
  "glm_coding",
  "kimi_coding",
  "minimax",
  "minimax_coding",
  "mimo",
  "mimo_coding",
] as const;

export type ProviderKey = typeof PROVIDER_KEYS[number];

export interface ProviderConfig {
  apiKey: string;
  model: string;
}

export interface LLMMultiConfig {
  activeProvider: ProviderKey;
  providers: Record<ProviderKey, ProviderConfig>;
}

export interface ProviderMeta {
  format: LLMConfig["format"];
  baseUrl: string;
  label: string;
  models: readonly string[];
  modelCatalog: "remote" | "static";
  subscription: boolean;
}

export const PROVIDER_META: Record<ProviderKey, ProviderMeta> = {
  gemini: {
    format: "gemini", baseUrl: "", label: "Gemini",
    models: ["gemini-3.1-flash-lite-preview", "gemini-2.5-flash", "gemini-2.5-flash-lite"],
    modelCatalog: "remote", subscription: false,
  },
  chatgpt: {
    format: "openai-compatible", baseUrl: "https://api.openai.com", label: "ChatGPT",
    models: ["gpt-4.1-mini", "gpt-5-nano", "gpt-5-mini"],
    modelCatalog: "remote", subscription: false,
  },
  deepseek: {
    format: "openai-compatible", baseUrl: "https://api.deepseek.com", label: "DeepSeek",
    models: ["deepseek-chat"], modelCatalog: "remote", subscription: false,
  },
  qwen: {
    format: "openai-compatible", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode", label: "Qwen",
    models: ["qwen3-flash", "qwen-plus"], modelCatalog: "remote", subscription: false,
  },
  kimi: {
    format: "openai-compatible", baseUrl: "https://api.moonshot.cn", label: "Kimi",
    models: ["kimi-k2.5", "moonshot-v1-8k"], modelCatalog: "remote", subscription: false,
  },
  glm: {
    format: "openai-compatible", baseUrl: "https://open.bigmodel.cn/api/paas/v4", label: "GLM",
    models: ["glm-5.2"], modelCatalog: "remote", subscription: false,
  },
  glm_coding: {
    format: "openai-compatible", baseUrl: "https://open.bigmodel.cn/api/coding/paas/v4", label: "GLM for Coding",
    models: ["GLM-4.7"], modelCatalog: "remote", subscription: true,
  },
  kimi_coding: {
    format: "openai-compatible", baseUrl: "https://api.kimi.com/coding", label: "Kimi for Coding",
    models: ["kimi-for-coding", "k3", "kimi-for-coding-highspeed"],
    modelCatalog: "static", subscription: true,
  },
  minimax: {
    format: "openai-compatible", baseUrl: "https://api.minimaxi.com", label: "MiniMax",
    models: ["MiniMax-M2.7", "MiniMax-M2.7-highspeed", "MiniMax-M2.5"],
    modelCatalog: "remote", subscription: false,
  },
  minimax_coding: {
    format: "openai-compatible", baseUrl: "https://api.minimaxi.com", label: "MiniMax for Coding",
    models: ["MiniMax-M2.7", "MiniMax-M2.7-highspeed", "MiniMax-M2.5"],
    modelCatalog: "remote", subscription: true,
  },
  mimo: {
    format: "openai-compatible", baseUrl: "https://api.xiaomimimo.com", label: "MiMo",
    models: ["mimo-v2.5", "mimo-v2.5-pro"], modelCatalog: "remote", subscription: false,
  },
  mimo_coding: {
    format: "openai-compatible", baseUrl: "https://token-plan-cn.xiaomimimo.com", label: "MiMo for Coding",
    models: ["mimo-v2.5", "mimo-v2.5-pro"], modelCatalog: "remote", subscription: true,
  },
};

export const DEFAULT_PROVIDERS = Object.fromEntries(
  PROVIDER_KEYS.map(provider => [
    provider,
    { apiKey: "", model: PROVIDER_META[provider].models[0] },
  ]),
) as Record<ProviderKey, ProviderConfig>;

export function resolveLLMConfig(multi: LLMMultiConfig): LLMConfig {
  const provider = multi.activeProvider;
  const config = multi.providers[provider];
  const meta = PROVIDER_META[provider];
  return {
    format: meta.format,
    apiKey: config.apiKey,
    baseUrl: meta.baseUrl,
    model: config.model,
  };
}

export function migrateLLMConfig(raw: unknown): LLMMultiConfig {
  if (raw && typeof raw === "object" && "activeProvider" in (raw as Record<string, unknown>)) {
    return raw as LLMMultiConfig;
  }
  const old = raw as { format?: string; apiKey?: string; model?: string } | undefined;
  const providers = { ...DEFAULT_PROVIDERS };
  if (old?.apiKey) {
    const provider: ProviderKey = old.format === "gemini" ? "gemini" : "chatgpt";
    providers[provider] = {
      apiKey: old.apiKey,
      model: old.model || DEFAULT_PROVIDERS[provider].model,
    };
    return { activeProvider: provider, providers };
  }
  return { activeProvider: "gemini", providers };
}
