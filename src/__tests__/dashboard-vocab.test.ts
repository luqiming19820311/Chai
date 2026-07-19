import { beforeEach, describe, expect, it } from "vitest";
import type { VocabRecord } from "../shared/types.ts";
import {
  removeDashboardVocab,
  summarizeDashboardVocab,
  summarizeEnrichedDashboardVocab,
} from "../options/dashboard-vocab.ts";
import {
  initializeWordDetails,
  resetWordDetailsForTests,
} from "../options/word-details.ts";

beforeEach(async () => {
  resetWordDetailsForTests();
  await initializeWordDetails(async path => {
    if (path.endsWith("dict-ecdict.json")) return { break: "v. 打破" };
    if (path.endsWith("lemma-map.json")) return {};
    if (path.endsWith("word-phonetics.json")) return { break: "breik" };
    throw new Error(`Unexpected path: ${path}`);
  });
});

function vocab(
  word: string,
  status: VocabRecord["status"],
  savedAt?: number,
): VocabRecord {
  return {
    id: word,
    word,
    status,
    encounter_count: 1,
    first_seen_at: 1,
    saved_at: savedAt,
    updated_at: savedAt ?? 1,
    is_dirty: false,
  };
}

describe("summarizeDashboardVocab", () => {
  it("does not count automatically discovered words as saved words", () => {
    const summary = summarizeDashboardVocab([
      vocab("because", "new"),
      vocab("warehouses", "learning"),
      vocab("method", "new", 30),
      vocab("known", "mastered"),
    ]);

    expect(summary.totalWords).toBe(1);
    expect(summary.masteredWords).toBe(1);
    expect(summary.vocab.map((record) => record.word)).toEqual(["method", "known"]);
  });

  it("recalculates both counters after selected records are deleted", () => {
    const summary = removeDashboardVocab([
      vocab("method", "new", 30),
      vocab("known", "mastered"),
      vocab("retained", "new", 20),
    ], new Set(["method", "known"]));

    expect(summary.totalWords).toBe(1);
    expect(summary.masteredWords).toBe(0);
    expect(summary.vocab.map((record) => record.word)).toEqual(["retained"]);
  });

  it("fills missing details before summarizing mastered words", () => {
    const summary = summarizeEnrichedDashboardVocab([
      vocab("break", "mastered"),
      vocab("method", "new", 30),
    ]);

    expect(summary.masteredWords).toBe(1);
    expect(summary.vocab[1]).toMatchObject({
      word: "break",
      phonetic: "breik",
    });
    expect(summary.vocab[1].definition).toContain("打破");
  });
});
