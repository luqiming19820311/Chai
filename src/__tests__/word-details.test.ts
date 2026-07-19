import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VocabRecord } from "../shared/types.ts";
import {
  fillMissingWordDetails,
  initializeWordDetails,
  lookupWordDetails,
  resetWordDetailsForTests,
} from "../options/word-details.ts";

beforeEach(async () => {
  resetWordDetailsForTests();
  const load = vi.fn(async (path: string) => {
    if (path.endsWith("dict-ecdict.json")) {
      return { break: "v. 打破", happen: "vi. 发生" };
    }
    if (path.endsWith("lemma-map.json")) return { happening: "happen" };
    if (path.endsWith("word-phonetics.json")) {
      return { break: "breik", happening: "ˈhæpәniŋ", happen: "ˈhæpən" };
    }
    throw new Error(`Unexpected path: ${path}`);
  });
  await initializeWordDetails(load);
});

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
