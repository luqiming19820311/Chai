import { useCallback, useEffect, useState } from "react";
import { deleteVocabRecords, moveVocabRecords, vocabContextDAO, vocabDAO } from "../../shared/db.ts";
import { EXAMPLE_DASHBOARD } from "../exampleData.ts";
import {
  attachDashboardContextDefinitions,
  summarizeEnrichedDashboardVocab,
  type DashboardVocabRecord,
} from "../dashboard-vocab.ts";
import { fillMissingWordDetails, initializeWordDetails } from "../word-details.ts";
import { syncKnownWordsStorage } from "../../shared/mastered-words.ts";

export interface DashboardSnapshot {
  totalWords: number;
  masteredWords: number;
  vocab: DashboardVocabRecord[];
  loading: boolean;
}

export interface DashboardData extends DashboardSnapshot {
  deleteVocab: (ids: string[]) => Promise<boolean>;
  moveVocab: (ids: string[], target: "new" | "mastered") => Promise<boolean>;
  refresh: () => Promise<boolean>;
}

export function useDashboardData(db: IDBDatabase | null, isExample?: boolean): DashboardData {
  const [data, setData] = useState<DashboardSnapshot>({
    totalWords: 0,
    masteredWords: 0,
    vocab: [],
    loading: true,
  });

  const load = useCallback(async (): Promise<boolean> => {
    await initializeWordDetails();
    if (isExample) {
      setData({
        ...summarizeEnrichedDashboardVocab(EXAMPLE_DASHBOARD.vocab),
        loading: false,
      });
      return true;
    }

    if (!db) return false;

    try {
      const [allVocab, contexts] = await Promise.all([
        vocabDAO.getAll(db),
        vocabContextDAO.getAll(db),
      ]);
      const enriched = allVocab.map(fillMissingWordDetails);
      const changed = enriched.filter((record, index) =>
        record.phonetic !== allVocab[index].phonetic || record.definition !== allVocab[index].definition,
      );
      await Promise.all(changed.map((record) => vocabDAO.update(db, record.id, {
        phonetic: record.phonetic,
        definition: record.definition,
      })));

      const summary = summarizeEnrichedDashboardVocab(enriched);
      setData({
        ...summary,
        vocab: attachDashboardContextDefinitions(summary.vocab, contexts),
        loading: false,
      });
      return true;
    } catch (error) {
      console.error("Failed to refresh dashboard vocabulary", error);
      return false;
    }
  }, [db, isExample]);

  useEffect(() => {
    void load();
  }, [load]);

  const deleteVocab = useCallback(async (ids: string[]): Promise<boolean> => {
    if (!db || isExample || ids.length === 0) return false;

    try {
      await deleteVocabRecords(db, ids);
      await syncKnownWordsStorage(db, chrome.storage.local);
      return load();
    } catch (error) {
      console.error("Failed to delete dashboard vocabulary", error);
      return false;
    }
  }, [db, isExample, load]);

  const moveVocab = useCallback(async (
    ids: string[],
    target: "new" | "mastered",
  ): Promise<boolean> => {
    if (!db || isExample || ids.length === 0) return false;
    try {
      await moveVocabRecords(db, ids, target);
      await syncKnownWordsStorage(db, chrome.storage.local);
      return load();
    } catch (error) {
      console.error("Failed to move dashboard vocabulary", error);
      return false;
    }
  }, [db, isExample, load]);

  return { ...data, deleteVocab, moveVocab, refresh: load };
}
