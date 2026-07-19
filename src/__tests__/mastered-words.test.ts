import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "fake-indexeddb/auto";
import {
  closeDB,
  DB_NAME,
  moveVocabRecords,
  openDB,
  resetDBInstance,
  vocabDAO,
} from "../shared/db.ts";
import {
  replaceKnownWords,
  setWordMastery,
  syncKnownWordsStorage,
  type KnownWordsStorage,
} from "../shared/mastered-words.ts";

class MemoryStorage implements KnownWordsStorage {
  data: Record<string, unknown> = {};

  async get(key: string): Promise<Record<string, unknown>> {
    return key in this.data ? { [key]: this.data[key] } : {};
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.data, items);
  }
}

let db: IDBDatabase;

beforeEach(async () => {
  resetDBInstance();
  db = await openDB(indexedDB);
});

afterEach(() => {
  closeDB();
  indexedDB.deleteDatabase(DB_NAME);
});

describe("mastered word storage consistency", () => {
  it("replaces the in-page known-word snapshot after storage changes", () => {
    const knownWords = new Set(["old"]);

    replaceKnownWords(knownWords, ["Coherent", "context"]);

    expect([...knownWords]).toEqual(["coherent", "context"]);
  });

  it("synchronizes dashboard mastery moves to knownWords", async () => {
    const storage = new MemoryStorage();
    const word = await vocabDAO.add(db, { word: "coherent", status: "new", saved_at: 1 });

    await moveVocabRecords(db, [word.id], "mastered");
    await syncKnownWordsStorage(db, storage);

    expect(storage.data.knownWords).toEqual(["coherent"]);
  });

  it("updates IndexedDB and knownWords together when mastery is toggled", async () => {
    const storage = new MemoryStorage();
    await vocabDAO.add(db, { word: "context", status: "new", saved_at: 1 });

    await setWordMastery(db, storage, "context", true);
    expect((await vocabDAO.getByWord(db, "context"))?.status).toBe("mastered");
    expect(storage.data.knownWords).toEqual(["context"]);

    await setWordMastery(db, storage, "context", false);
    expect((await vocabDAO.getByWord(db, "context"))?.status).toBe("new");
    expect(storage.data.knownWords).toEqual([]);
  });
});
