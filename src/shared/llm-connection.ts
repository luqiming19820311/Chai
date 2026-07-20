import type { LLMConfig, ProviderKey } from "./types.ts";
import { providerHttpErrorMessage } from "./provider-errors.ts";

interface ConnectionRequest {
  url: string;
  body: Record<string, unknown>;
  headers: Record<string, string>;
}

function buildConnectionRequest(provider: ProviderKey, config: LLMConfig): ConnectionRequest {
  if (provider === "gemini") {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`,
      body: {
        contents: [{ parts: [{ text: "Reply with OK." }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 8, thinkingConfig: { thinkingBudget: 0 } },
      },
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.apiKey,
      },
    };
  }

  const isGlm = provider === "glm" || provider === "glm_coding";
  const body: Record<string, unknown> = {
    model: config.model,
    messages: [{
      role: "user",
      content: isGlm ? 'Return exactly {"ok":true} as valid JSON.' : "Reply with OK.",
    }],
    ...(provider === "chatgpt" ? { max_completion_tokens: 8 } : { max_tokens: isGlm ? 64 : 8 }),
  };
  if (provider === "deepseek") body.thinking = { type: "disabled" };
  if (isGlm) {
    body.thinking = { type: "disabled" };
    body.response_format = { type: "json_object" };
  }

  const path = provider === "glm" || provider === "glm_coding"
    ? "/chat/completions"
    : "/v1/chat/completions";
  return {
    url: `${config.baseUrl.replace(/\/+$/, "")}${path}`,
    body,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
  };
}

export async function testLLMConnection(
  provider: ProviderKey,
  config: LLMConfig,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const request = buildConnectionRequest(provider, config);
  let response: Response;
  try {
    response = await fetcher(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
    });
  } catch {
    throw new Error("连接测试失败，请检查网络");
  }

  if (!response.ok) {
    throw new Error(providerHttpErrorMessage(response.status, "连接测试失败"));
  }

  if (provider === "glm" || provider === "glm_coding") {
    await validateGlmResponse(response);
  }
}

async function validateGlmResponse(response: Response): Promise<void> {
  try {
    const data = await response.json() as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    const value = content ? JSON.parse(content) as { ok?: unknown } : null;
    if (value?.ok !== true) throw new Error();
  } catch {
    throw new Error("连接测试返回格式无效");
  }
}
