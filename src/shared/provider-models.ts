import type { ProviderKey } from "./types.ts";
import { PROVIDER_KEYS, PROVIDER_META } from "./types.ts";
import { providerHttpErrorMessage } from "./provider-errors.ts";

export interface ModelListRequest {
  url: string;
  headers: Record<string, string>;
}

export type ProviderModelCatalog = Record<ProviderKey, string[]>;

export interface ProviderModelCatalogStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const PROVIDER_MODEL_CATALOG_STORAGE_KEY = "providerModelCatalog";

interface GeminiModel {
  name?: string;
  supportedGenerationMethods?: string[];
}

const SPECIALIZED_MODEL = /(?:embedding|realtime|audio|asr|speech|tts|transcri|whisper|image|imagen|video|dall-e|sora|veo|lyria|moderation|robotics|computer-use|deep-research|search-preview|codex)/i;

export function buildModelListRequest(
  provider: ProviderKey,
  apiKey: string,
): ModelListRequest {
  if (provider === "gemini") {
    return {
      url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
      headers: { "x-goog-api-key": apiKey },
    };
  }

  const baseUrl = PROVIDER_META[provider].baseUrl.replace(/\/+$/, "");
  const suffix = provider === "deepseek" || provider === "glm" || provider === "glm_coding"
    ? "/models"
    : "/v1/models";
  return {
    url: `${baseUrl}${suffix}`,
    headers: { Authorization: `Bearer ${apiKey}` },
  };
}

function isProviderTextModel(provider: ProviderKey, id: string): boolean {
  if (!id || SPECIALIZED_MODEL.test(id)) return false;

  switch (provider) {
    case "gemini":
      return /^(?:gemini|gemma)-/i.test(id);
    case "chatgpt":
      return /^(?:gpt-|o\d(?:[-:.]|$)|chat(?:gpt)?-|ft:(?:gpt-|o\d))/i.test(id);
    case "deepseek":
      return /^deepseek-/i.test(id);
    case "qwen":
      return /^(?:qwen|qwq)/i.test(id);
    case "kimi":
      return /^(?:kimi-|moonshot-)/i.test(id);
    case "glm":
    case "glm_coding":
      return /^glm-/i.test(id) && !/^glm-\d+(?:\.\d+)?v(?:-|$)/i.test(id);
    case "kimi_coding":
      return /^(?:k3|kimi-for-coding(?:-highspeed)?)$/i.test(id);
    case "minimax":
    case "minimax_coding":
      return /^MiniMax-M/i.test(id);
    case "mimo":
    case "mimo_coding":
      return /^mimo-/i.test(id);
  }
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

export function parseProviderModels(provider: ProviderKey, data: unknown): string[] {
  if (!data || typeof data !== "object") return [];

  if (provider === "gemini") {
    const models = (data as { models?: GeminiModel[] }).models;
    if (!Array.isArray(models)) return [];
    return unique(models.flatMap(model => {
      const id = model.name?.replace(/^models\//, "") ?? "";
      const canGenerate = model.supportedGenerationMethods?.includes("generateContent");
      return canGenerate && isProviderTextModel(provider, id) ? [id] : [];
    }));
  }

  const models = (data as { data?: { id?: string }[] }).data;
  if (!Array.isArray(models)) return [];
  return unique(models.flatMap(model => {
    const id = typeof model.id === "string" ? model.id.trim() : "";
    return isProviderTextModel(provider, id) ? [id] : [];
  }));
}

export function selectAvailableModel(current: string, models: string[]): string {
  return models.includes(current) ? current : (models[0] ?? current);
}

export function mergeModelOptions(current: string, models: string[]): string[] {
  return unique(current ? [current, ...models] : models);
}

export function updateModelCatalog(
  catalog: ProviderModelCatalog,
  provider: ProviderKey,
  models: string[],
): ProviderModelCatalog {
  return { ...catalog, [provider]: models };
}

export async function loadProviderModelCatalog(
  storage: ProviderModelCatalogStorage,
  fallback: ProviderModelCatalog,
): Promise<ProviderModelCatalog> {
  const catalog = Object.fromEntries(
    PROVIDER_KEYS.map(provider => [provider, [...fallback[provider]]]),
  ) as ProviderModelCatalog;

  try {
    const stored = await storage.get(PROVIDER_MODEL_CATALOG_STORAGE_KEY);
    const value = stored[PROVIDER_MODEL_CATALOG_STORAGE_KEY];
    if (!value || typeof value !== "object") return catalog;

    for (const provider of PROVIDER_KEYS) {
      const models = (value as Partial<Record<ProviderKey, unknown>>)[provider];
      if (!Array.isArray(models)) continue;
      const normalized = unique(models.flatMap(model =>
        typeof model === "string" && model.trim() ? [model.trim()] : []
      ));
      if (normalized.length > 0) catalog[provider] = normalized;
    }
  } catch {
    return catalog;
  }

  return catalog;
}

export async function saveProviderModelCatalog(
  storage: ProviderModelCatalogStorage,
  catalog: ProviderModelCatalog,
): Promise<void> {
  const stored = Object.fromEntries(
    PROVIDER_KEYS.map(provider => [provider, [...catalog[provider]]]),
  ) as ProviderModelCatalog;
  await storage.set({ [PROVIDER_MODEL_CATALOG_STORAGE_KEY]: stored });
}

export async function fetchProviderModels(
  provider: ProviderKey,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<string[]> {
  const request = buildModelListRequest(provider, apiKey);
  let response: Response;
  try {
    response = await fetcher(request.url, { headers: request.headers });
  } catch {
    throw new Error("模型列表拉取失败，请检查网络");
  }

  if (!response.ok) {
    throw new Error(providerHttpErrorMessage(response.status, "模型列表拉取失败"));
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("模型列表返回格式无效");
  }

  const models = parseProviderModels(provider, data);
  if (models.length === 0) throw new Error("没有找到可用于句子分析的模型");
  return models;
}
