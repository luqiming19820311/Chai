import { describe, expect, it, vi } from "vitest";
import { loadExtensionJson } from "../shared/extension-data.ts";

describe("loadExtensionJson", () => {
  it("loads bundled data through an extension URL without bundling the payload", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('{"coherent":"连贯的"}'));
    const getUrl = vi.fn((path: string) => `chrome-extension://test/${path}`);

    await expect(loadExtensionJson<Record<string, string>>(
      "data/dict-ecdict.json",
      getUrl,
      fetcher,
    )).resolves.toEqual({ coherent: "连贯的" });
    expect(getUrl).toHaveBeenCalledWith("data/dict-ecdict.json");
    expect(fetcher).toHaveBeenCalledWith("chrome-extension://test/data/dict-ecdict.json");
  });

  it("rejects a missing bundled resource", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("missing", { status: 404 }));

    await expect(loadExtensionJson("data/missing.json", path => path, fetcher))
      .rejects.toThrow("Failed to load extension data: data/missing.json (404)");
  });
});
