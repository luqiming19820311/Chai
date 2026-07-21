import { useCallback, useEffect, useState } from "react";
import { deleteVocabRecords, vocabContextDAO, vocabDAO } from "../../shared/db.ts";
import { groupDailyReviewVocab } from "../daily-review-vocab.ts";
import {
  attachDashboardContextDefinitions,
  type DashboardVocabRecord,
} from "../dashboard-vocab.ts";
import { fillMissingWordDetails, initializeWordDetails } from "../word-details.ts";
import { syncKnownWordsStorage } from "../../shared/mastered-words.ts";

export interface ReviewSnapshot {
  newWords: DashboardVocabRecord[];
  masteredWords: DashboardVocabRecord[];
  loading: boolean;
}

export interface ReviewData extends ReviewSnapshot {
  deleteVocab: (ids: string[]) => Promise<boolean>;
}

export function useReviewData(db: IDBDatabase | null): ReviewData {
  const [data, setData] = useState<ReviewSnapshot>({
    newWords: [],
    masteredWords: [],
    loading: true,
  });

  const load = useCallback(async (): Promise<boolean> => {
    if (!db) return false;

    try {
      await initializeWordDetails();
      const [storedRecords, contexts] = await Promise.all([
        vocabDAO.getAll(db),
        vocabContextDAO.getAll(db),
      ]);
      const records = attachDashboardContextDefinitions(
        storedRecords.map(fillMissingWordDetails),
        contexts,
      );
      setData({ ...groupDailyReviewVocab(records), loading: false });
      return true;
    } catch (error) {
      console.error("Failed to load daily review vocabulary", error);
      return false;
    }
  }, [db]);

  useEffect(() => {
    void load();
  }, [load]);

  const deleteVocab = useCallback(async (ids: string[]): Promise<boolean> => {
    if (!db || ids.length === 0) return false;
    try {
      await deleteVocabRecords(db, ids);
      await syncKnownWordsStorage(db, chrome.storage.local);
      return load();
    } catch (error) {
      console.error("Failed to delete daily review vocabulary", error);
      return false;
    }
  }, [db, load]);

  return { ...data, deleteVocab };
}
