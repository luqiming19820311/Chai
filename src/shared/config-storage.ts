import type { BaitConfig, ProviderKey } from "./types.ts";
import { DEFAULT_CONFIG, normalizeConfig } from "./types.ts";

export const LOCAL_API_KEYS_KEY = "llmApiKeys";

export interface StorageAreaLike {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const PROVIDERS: ProviderKey[] = ["gemini", "chatgpt", "deepseek", "qwen", "kimi"];

function stripApiKeys(config: BaitConfig): BaitConfig {
  const providers = { ...config.llm.providers };
  for (const provider of PROVIDERS) {
    providers[provider] = { ...providers[provider], apiKey: "" };
  }
  return {
    ...config,
    disabledSites: [...config.disabledSites],
    llm: { ...config.llm, providers },
  };
}

function collectApiKeys(config: BaitConfig): Partial<Record<ProviderKey, string>> {
  const keys: Partial<Record<ProviderKey, string>> = {};
  for (const provider of PROVIDERS) {
    const apiKey = config.llm.providers[provider].apiKey;
    if (apiKey) keys[provider] = apiKey;
  }
  return keys;
}

export async function loadStoredConfig(
  syncStorage: StorageAreaLike,
  localStorage: StorageAreaLike,
): Promise<BaitConfig> {
  const [syncItems, localItems] = await Promise.all([
    syncStorage.get(Object.keys(DEFAULT_CONFIG)),
    localStorage.get(LOCAL_API_KEYS_KEY),
  ]);
  const syncedConfig = normalizeConfig(syncItems as Partial<BaitConfig>);
  const localValue = localItems[LOCAL_API_KEYS_KEY];
  const localKeys = localValue && typeof localValue === "object"
    ? localValue as Partial<Record<ProviderKey, string>>
    : {};
  const providers = { ...syncedConfig.llm.providers };

  for (const provider of PROVIDERS) {
    const localKey = localKeys[provider];
    providers[provider] = {
      ...providers[provider],
      apiKey: typeof localKey === "string"
        ? localKey
        : providers[provider].apiKey,
    };
  }

  const config: BaitConfig = {
    ...syncedConfig,
    llm: { ...syncedConfig.llm, providers },
  };

  const hasLegacySyncedKey = PROVIDERS.some(
    provider => syncedConfig.llm.providers[provider].apiKey !== "",
  );
  if (hasLegacySyncedKey) {
    await Promise.all([
      localStorage.set({ [LOCAL_API_KEYS_KEY]: collectApiKeys(config) }),
      syncStorage.set({ llm: stripApiKeys(config).llm }),
    ]);
  }

  return config;
}

export async function saveStoredConfig(
  syncStorage: StorageAreaLike,
  localStorage: StorageAreaLike,
  config: BaitConfig,
): Promise<void> {
  const syncedConfig = stripApiKeys(config);
  await Promise.all([
    syncStorage.set(syncedConfig as unknown as Record<string, unknown>),
    localStorage.set({ [LOCAL_API_KEYS_KEY]: collectApiKeys(config) }),
  ]);
}
