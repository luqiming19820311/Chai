import { describe, expect, it, vi } from "vitest";
import { ChunkBatchQueue } from "../background/batch-queue.ts";
import type { ChunkResult } from "../shared/types.ts";

function result(sentence: string, chunked = sentence): ChunkResult {
  return { original: sentence, chunked, isSimple: false, newWords: [] };
}

describe("ChunkBatchQueue", () => {
  it("resolves every caller when duplicate sentences share one batch", async () => {
    const processor = vi.fn(async (sentences: string[]) =>
      sentences.map(sentence => result(sentence, `${sentence} / chunked`))
    );
    const queue = new ChunkBatchQueue(processor, result, 60_000, 5);

    const first = queue.add("The same sentence.");
    const second = queue.add("The same sentence.");
    await queue.flush();

    await expect(Promise.all([first, second])).resolves.toEqual([
      result("The same sentence.", "The same sentence. / chunked"),
      result("The same sentence.", "The same sentence. / chunked"),
    ]);
    expect(processor).toHaveBeenCalledWith(["The same sentence."]);
  });

  it("resolves all callers with fallbacks when processing fails", async () => {
    const queue = new ChunkBatchQueue(
      async () => { throw new Error("network failure"); },
      result,
      60_000,
      5,
    );

    const first = queue.add("First.");
    const second = queue.add("Second.");
    await queue.flush();

    await expect(Promise.all([first, second])).resolves.toEqual([
      result("First."),
      result("Second."),
    ]);
  });
});
