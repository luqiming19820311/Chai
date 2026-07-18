import { describe, expect, it } from "vitest";
import type { VocabRecord } from "../shared/types.ts";
import { fillMissingWordDetails, lookupWordDetails } from "../options/word-details.ts";

function record(overrides: Partial<VocabRecord> = {}): VocabRecord {
  return {
    id: "word-1",
    word: "break",
    status: "mastered",
    encounter_count: 1,
    first_seen_at: 1,
    updated_at: 1,
    is_dirty: false,
    ...overrides,
  };
}

describe("offline word details", () => {
  it("returns the bundled phonetic and Chinese definition", () => {
    const details = lookupWordDetails("break");

    expect(details.phonetic).toBe("breik");
    expect(details.definition).toContain("打破");
  });

  it("uses the lemma to fill an inflected word", () => {
    const details = lookupWordDetails("happening");

    expect(details.phonetic).toBe("ˈhæpәniŋ");
    expect(details.definition).toContain("发生");
  });

  it("fills only missing fields and preserves stored details", () => {
    const filled = fillMissingWordDetails(record({
      phonetic: "stored-phonetic",
      definition: "stored-definition",
    }));

    expect(filled.phonetic).toBe("stored-phonetic");
    expect(filled.definition).toBe("stored-definition");
  });

  it("does not invent details for an unknown word", () => {
    expect(lookupWordDetails("notawordfromthisdictionary")).toEqual({});
  });
});
