import { pendingSentenceDAO, recordVocabEncounter } from "../shared/db.ts";

export interface SaveSentenceInput {
  text: string;
  source_url: string;
  source_hostname: string;
  manual: boolean;
  new_words: string[];
}

export async function savePendingSentenceWithVocabulary(
  db: IDBDatabase,
  input: SaveSentenceInput,
): Promise<boolean> {
  const record = await pendingSentenceDAO.add(db, input);
  if (!record) return false;

  for (const word of input.new_words) {
    await recordVocabEncounter(db, {
      word,
      sentence: input.text,
      sourceUrl: input.source_url,
    });
  }
  return true;
}
