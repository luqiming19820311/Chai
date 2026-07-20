import {
  resolveLLMConfig,
  type BaitConfig,
  type LLMConfig,
  type WordExplanationFailureReason,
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
  } catch (error) {
    return { ok: false, reason: classifyFailure(error) };
  }
}

function classifyFailure(error: unknown): WordExplanationFailureReason {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("超时")) return "timeout";

  const status = message.match(/\((\d{3})\)/)?.[1];
  if (status === "401" || status === "403") return "permission_error";
  if (status === "402" || status === "429") return "quota_error";
  if (status === "404") return "model_error";

  if (message.includes("JSON 格式无效") ||
      message.includes("讲解为空") ||
      message.includes("空响应")) {
    return "invalid_response";
  }
  return "request_failed";
}
