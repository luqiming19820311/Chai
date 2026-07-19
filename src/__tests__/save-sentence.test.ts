import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import {
  closeDB,
  DB_NAME,
  openDB,
  resetDBInstance,
  vocabContextDAO,
  vocabDAO,
} from "../shared/db.ts";
import { savePendingSentenceWithVocabulary } from "../background/save-sentence.ts";

let db: IDBDatabase;

beforeEach(async () => {
  resetDBInstance();
  db = await openDB(indexedDB);
});

afterEach(() => {
  closeDB();
  indexedDB.deleteDatabase(DB_NAME);
});

describe("savePendingSentenceWithVocabulary", () => {
  it("does not count vocabulary again when the sentence is already pending", async () => {
    const input = {
      text: "A repeated sentence contains a coherent example.",
      source_url: "https://example.com/article",
      source_hostname: "example.com",
      manual: false,
      new_words: ["coherent"],
    };

    expect(await savePendingSentenceWithVocabulary(db, input)).toBe(true);
    expect(await savePendingSentenceWithVocabulary(db, input)).toBe(false);

    const word = await vocabDAO.getByWord(db, "coherent");
    expect(word?.encounter_count).toBe(1);
    expect(await vocabContextDAO.getByVocabId(db, word!.id)).toHaveLength(1);
  });
});
