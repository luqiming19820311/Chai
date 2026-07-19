import {
  resolveLLMConfig,
  type BaitConfig,
  type LLMConfig,
  type WordAnalysisResponse,
} from "../shared/types.ts";
import { analyzeWord, type WordAnalysisInput } from "../shared/word-analysis.ts";

type AnalyzeWord = (input: WordAnalysisInput, config: LLMConfig, signal?: AbortSignal) => Promise<string>;

export async function handleWordAnalysis(
  input: WordAnalysisInput,
  config: BaitConfig,
  analyze: AnalyzeWord = analyzeWord,
  signal?: AbortSignal,
): Promise<WordAnalysisResponse> {
  const llmConfig = resolveLLMConfig(config.llm);
  if (!llmConfig.apiKey) {
    return { ok: false, reason: "no_api_key" };
  }

  try {
    const explanation = await analyze(input, llmConfig, signal);
    return { ok: true, explanation };
  } catch {
    return { ok: false, reason: "request_failed" };
  }
}
