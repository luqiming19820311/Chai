import type { ProviderKey } from "./types.ts";
import { PROVIDER_META } from "./types.ts";

export interface ModelListRequest {
  url: string;
  headers: Record<string, string>;
}

export type ProviderModelCatalog = Record<ProviderKey, string[]>;

interface GeminiModel {
  name?: string;
  supportedGenerationMethods?: string[];
}

const SPECIALIZED_MODEL = /(?:embedding|realtime|audio|tts|transcri|whisper|image|imagen|dall-e|sora|veo|lyria|moderation|robotics|computer-use|deep-research|search-preview|codex)/i;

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
  const suffix = provider === "deepseek" ? "/models" : "/v1/models";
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
    if (response.status === 401 || response.status === 403) throw new Error("API Key 无效");
    if (response.status === 429) throw new Error("请求过于频繁，请稍后重试");
    throw new Error(`模型列表拉取失败（HTTP ${response.status}）`);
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
