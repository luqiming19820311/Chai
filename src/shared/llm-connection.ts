import type { LLMConfig, ProviderKey } from "./types.ts";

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

  const body: Record<string, unknown> = {
    model: config.model,
    messages: [{ role: "user", content: "Reply with OK." }],
    ...(provider === "chatgpt" ? { max_completion_tokens: 8 } : { max_tokens: 8 }),
  };
  if (provider === "deepseek") body.thinking = { type: "disabled" };

  return {
    url: `${config.baseUrl.replace(/\/+$/, "")}/v1/chat/completions`,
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

  if (!response.ok) throw new Error(`连接测试失败（HTTP ${response.status}）`);
}
