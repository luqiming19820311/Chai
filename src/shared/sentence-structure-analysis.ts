import type {
  LLMConfig,
  SentenceComponentRole,
  SentenceStructureAnalysis,
  SentenceStructureComponent,
} from "./types.ts";
import { buildGeminiRequest, buildOpenAIRequest } from "./llm-adapter.ts";
import { fetchWithTimeout } from "./llm-request.ts";

const SENTENCE_STRUCTURE_TIMEOUT_MS = 25_000;
const SENTENCE_STRUCTURE_MAX_TOKENS = 900;
const KIMI_CODING_SENTENCE_STRUCTURE_TIMEOUT_MS = 60_000;
const KIMI_CODING_SENTENCE_STRUCTURE_MAX_TOKENS = 16_000;

const VALID_ROLES = new Set<SentenceComponentRole>([
  "subject", "predicate", "object", "complement",
  "attribute", "adverbial", "clause", "other",
]);

export function normalizeSentenceText(sentence: string): string {
  return sentence.replace(/\s+/g, " ").trim();
}

export function isValidSentenceForStructure(sentence: string): boolean {
  const normalized = normalizeSentenceText(sentence);
  const words = normalized.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? [];
  if (normalized.length > 800 || words.length < 3 || words.length > 120) return false;
  const letters = normalized.match(/[A-Za-z]/g)?.length ?? 0;
  return letters >= Math.max(6, normalized.length * 0.45);
}

export function buildSentenceStructurePrompt(sentence: string): string {
  return `You are an English grammar tutor for Chinese readers. Analyze the sentence below using only the grammatical components that actually exist.

Sentence:
${sentence}

Allowed role values:
subject | predicate | object | complement | attribute | adverbial | clause | other

Rules:
- 只返回句中实际存在的成分，不要为了凑齐主谓宾而虚构成分。
- Keep every component text exactly as it appears in the sentence.
- Order components by their appearance in the sentence.
- label and meaning must be concise Chinese. meaning is the component's meaning in this context.
- structure is a concise Chinese summary such as "状语 + 主语 + 谓语 + 时间状语".
- translation is a natural Chinese translation of the whole sentence.

Return valid JSON only, without markdown fences:
{
  "structure": "结构摘要",
  "components": [
    { "role": "subject", "label": "主语", "text": "original text", "meaning": "本句中的中文意思" }
  ],
  "translation": "整句中文翻译"
}`;
}

export function parseSentenceStructureJson(text: string): SentenceStructureAnalysis {
  let cleaned = text.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) cleaned = fence[1].trim();

  let raw: unknown;
  try {
    raw = JSON.parse(cleaned);
  } catch {
    throw new Error("句型分析 JSON 格式无效");
  }

  const value = raw as Record<string, unknown>;
  const structure = String(value.structure ?? "").trim();
  const translation = String(value.translation ?? "").trim();
  const components = Array.isArray(value.components)
    ? value.components.map(parseComponent).filter((item): item is SentenceStructureComponent => item !== null)
    : [];

  if (!structure || !translation || components.length === 0) {
    throw new Error("句型分析结果不完整");
  }
  return { structure, components, translation };
}

function parseComponent(raw: unknown): SentenceStructureComponent | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const rawRole = String(value.role ?? "other") as SentenceComponentRole;
  const role = VALID_ROLES.has(rawRole) ? rawRole : "other";
  const label = String(value.label ?? "").trim();
  const text = String(value.text ?? "").trim();
  const meaning = String(value.meaning ?? "").trim();
  if (!label || !text || !meaning) return null;
  return { role, label, text, meaning };
}

export async function analyzeSentenceStructure(
  sentence: string,
  config: LLMConfig,
  signal?: AbortSignal,
): Promise<SentenceStructureAnalysis> {
  const prompt = buildSentenceStructurePrompt(sentence);
  const isKimiCoding = config.format === "openai-compatible" &&
    /^https:\/\/api\.kimi\.com\/coding\/?$/i.test(config.baseUrl);
  const maxTokens = isKimiCoding
    ? KIMI_CODING_SENTENCE_STRUCTURE_MAX_TOKENS
    : SENTENCE_STRUCTURE_MAX_TOKENS;
  const timeoutMs = isKimiCoding
    ? KIMI_CODING_SENTENCE_STRUCTURE_TIMEOUT_MS
    : SENTENCE_STRUCTURE_TIMEOUT_MS;
  const request = config.format === "gemini"
    ? buildGeminiRequest(prompt, config, maxTokens)
    : buildOpenAIRequest(prompt, config, maxTokens);
  const response = await fetchWithTimeout(request.url, {
    method: "POST",
    headers: request.headers,
    body: JSON.stringify(request.body),
    signal,
  }, timeoutMs);
  if (!response.ok) throw new Error(`句型分析请求失败 (${response.status})`);
  const data = await response.json();
  return parseSentenceStructureJson(extractResponseText(data, config.format));
}

function extractResponseText(data: unknown, format: LLMConfig["format"]): string {
  if (format === "gemini") {
    const value = data as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = value.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("句型分析返回了空响应");
    return text;
  }
  const value = data as { choices?: { message?: { content?: string } }[] };
  const text = value.choices?.[0]?.message?.content;
  if (!text) throw new Error("句型分析返回了空响应");
  return text;
}
