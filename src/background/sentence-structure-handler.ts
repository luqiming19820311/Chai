import { analyzeSentenceStructure, isValidSentenceForStructure } from "../shared/sentence-structure-analysis.ts";
import {
  resolveLLMConfig,
  type BaitConfig,
  type LLMConfig,
  type SentenceStructureAnalysis,
  type SentenceStructureResponse,
} from "../shared/types.ts";

type AnalyzeSentenceStructure = (
  sentence: string,
  config: LLMConfig,
  signal?: AbortSignal,
) => Promise<SentenceStructureAnalysis>;

export async function handleSentenceStructureAnalysis(
  sentence: string,
  config: BaitConfig,
  analyze: AnalyzeSentenceStructure = analyzeSentenceStructure,
  signal?: AbortSignal,
): Promise<SentenceStructureResponse> {
  const llmConfig = resolveLLMConfig(config.llm);
  if (!llmConfig.apiKey) return { ok: false, reason: "no_api_key" };
  if (!isValidSentenceForStructure(sentence)) return { ok: false, reason: "invalid_sentence" };

  try {
    return { ok: true, analysis: await analyze(sentence, llmConfig, signal) };
  } catch {
    return { ok: false, reason: "request_failed" };
  }
}
