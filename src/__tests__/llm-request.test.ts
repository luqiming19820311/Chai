import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout } from "../shared/llm-request.ts";

afterEach(() => {
  vi.useRealTimers();
});

describe("fetchWithTimeout", () => {
  it("中止长期无响应的模型请求并返回统一超时错误", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as unknown as typeof fetch;

    const request = fetchWithTimeout("https://api.example.com", {}, 100, fetcher);
    const assertion = expect(request).rejects.toThrow("模型请求超时，请重试");
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
  });

  it("调用方中止请求时会立即中止底层 fetch", async () => {
    const caller = new AbortController();
    const fetcher = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as unknown as typeof fetch;

    const request = fetchWithTimeout("https://api.example.com", { signal: caller.signal }, 10_000, fetcher);
    caller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });
});
