import { describe, expect, it } from "vitest";
import type { VocabRecord } from "../shared/types.ts";
import { groupDailyReviewVocab } from "../options/daily-review-vocab.ts";

const NOW = new Date(2026, 6, 18, 12, 0, 0).getTime();
const TODAY_START = new Date(2026, 6, 18, 0, 0, 0).getTime();

function vocab(
  word: string,
  status: VocabRecord["status"],
  timestamps: Pick<Partial<VocabRecord>, "saved_at" | "mastered_at"> = {},
): VocabRecord {
  return {
    id: word,
    word,
    status,
    encounter_count: 1,
    first_seen_at: TODAY_START - 1000,
    updated_at: NOW,
    is_dirty: false,
    ...timestamps,
  };
}

describe("groupDailyReviewVocab", () => {
  it("includes only words explicitly saved today in the new-word column", () => {
    const grouped = groupDailyReviewVocab([
      vocab("saved", "new", { saved_at: TODAY_START + 1000 }),
      vocab("automatic", "new"),
      vocab("old", "new", { saved_at: TODAY_START - 1 }),
    ], NOW);

    expect(grouped.newWords.map((record) => record.word)).toEqual(["saved"]);
  });

  it("includes only words mastered today in the mastered column", () => {
    const grouped = groupDailyReviewVocab([
      vocab("mastered", "mastered", { mastered_at: TODAY_START + 2000 }),
      vocab("old-mastered", "mastered", { mastered_at: TODAY_START - 1 }),
    ], NOW);

    expect(grouped.masteredWords.map((record) => record.word)).toEqual(["mastered"]);
  });

  it("shows a word saved and mastered today only in the mastered column", () => {
    const grouped = groupDailyReviewVocab([
      vocab("moved", "mastered", {
        saved_at: TODAY_START + 1000,
        mastered_at: TODAY_START + 2000,
      }),
    ], NOW);

    expect(grouped.newWords).toEqual([]);
    expect(grouped.masteredWords.map((record) => record.word)).toEqual(["moved"]);
  });

  it("uses the local day boundary and sorts newest first", () => {
    const grouped = groupDailyReviewVocab([
      vocab("midnight", "new", { saved_at: TODAY_START }),
      vocab("latest", "new", { saved_at: TODAY_START + 3000 }),
      vocab("next-day", "new", { saved_at: new Date(2026, 6, 19, 0, 0, 0).getTime() }),
    ], NOW);

    expect(grouped.newWords.map((record) => record.word)).toEqual(["latest", "midnight"]);
  });
});
