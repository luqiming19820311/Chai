import { vocabDAO } from "./db.ts";

export const KNOWN_WORDS_KEY = "knownWords";

export interface KnownWordsStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export function replaceKnownWords(target: Set<string>, words: unknown): void {
  target.clear();
  if (!Array.isArray(words)) return;
  for (const word of words) {
    if (typeof word === "string" && word.trim()) target.add(word.trim().toLowerCase());
  }
}

export async function syncKnownWordsStorage(
  db: IDBDatabase,
  storage: KnownWordsStorage,
): Promise<Set<string>> {
  const masteredWords = await vocabDAO.getMasteredWords(db);
  const words = [...masteredWords].sort();
  await storage.set({ [KNOWN_WORDS_KEY]: words });
  return new Set(words);
}

export async function setWordMastery(
  db: IDBDatabase,
  storage: KnownWordsStorage,
  word: string,
  mastered: boolean,
): Promise<Set<string>> {
  const normalized = word.trim().toLowerCase();
  if (!normalized) return syncKnownWordsStorage(db, storage);

  const existing = await vocabDAO.getByWord(db, normalized);
  if (existing) {
    if (mastered) {
      await vocabDAO.markMastered(db, existing.id);
    } else {
      await vocabDAO.update(db, existing.id, {
        status: "new",
        saved_at: existing.saved_at ?? Date.now(),
        mastered_at: undefined,
      });
    }
  } else if (mastered) {
    await vocabDAO.add(db, {
      word: normalized,
      status: "mastered",
      mastered_at: Date.now(),
    });
  }

  return syncKnownWordsStorage(db, storage);
}
