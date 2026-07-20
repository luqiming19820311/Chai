import { beforeEach, describe, expect, it } from "vitest";
import type { VocabContextRecord, VocabRecord } from "../shared/types.ts";
import {
  attachDashboardContextDefinitions,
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

  it("keeps the dictionary definition and exposes the saved AI context explanation", () => {
    const record = {
      ...vocab("planetary", "new", 30),
      definition: "a. 行星的, 流浪的, 迁移不定的",
    };
    const contexts: VocabContextRecord[] = [
      {
        id: "ai-context",
        vocab_id: record.id,
        sentence: "Planetary exploration is accelerating.",
        context_definition: "在这句话中，planetary 意为“行星的”，修饰 exploration。",
        source_url: "https://example.com/planetary",
        created_at: 20,
        updated_at: 20,
        is_dirty: true,
      },
      {
        id: "fallback-context",
        vocab_id: record.id,
        sentence: "Another planetary mission launched.",
        context_definition: record.definition,
        source_url: "https://example.com/fallback",
        created_at: 30,
        updated_at: 30,
        is_dirty: true,
      },
    ];

    const [enriched] = attachDashboardContextDefinitions([record], contexts);

    expect(enriched.definition).toBe(record.definition);
    expect(enriched.contextDefinition).toBe(
      "在这句话中，planetary 意为“行星的”，修饰 exploration。",
    );
  });

  it("does not duplicate a dictionary fallback as an AI explanation", () => {
    const record = {
      ...vocab("planetary", "new", 30),
      definition: "a. 行星的, 流浪的, 迁移不定的",
    };
    const contexts: VocabContextRecord[] = [{
      id: "fallback-context",
      vocab_id: record.id,
      sentence: "A planetary mission launched.",
      context_definition: record.definition,
      source_url: "https://example.com/fallback",
      created_at: 30,
      updated_at: 30,
      is_dirty: true,
    }];

    expect(attachDashboardContextDefinitions([record], contexts)[0].contextDefinition)
      .toBeUndefined();
  });
});
