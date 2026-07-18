import type { VocabRecord } from "../shared/types.ts";
import { fillMissingWordDetails } from "./word-details.ts";

export interface DashboardVocabSummary {
  totalWords: number;
  masteredWords: number;
  vocab: VocabRecord[];
}

/** 只把用户明确保存的词计入生词；已掌握词仍完整展示。 */
export function summarizeDashboardVocab(
  records: VocabRecord[],
): DashboardVocabSummary {
  const visible = records.filter(
    (record) => record.status === "mastered" || record.saved_at !== undefined,
  );

  return {
    totalWords: visible.filter((record) => record.status !== "mastered").length,
    masteredWords: visible.filter((record) => record.status === "mastered").length,
    vocab: [...visible].sort((a, b) => b.updated_at - a.updated_at),
  };
}

export function removeDashboardVocab(
  records: VocabRecord[],
  deletedIds: ReadonlySet<string>,
): DashboardVocabSummary {
  return summarizeDashboardVocab(records.filter((record) => !deletedIds.has(record.id)));
}

export function summarizeEnrichedDashboardVocab(records: VocabRecord[]): DashboardVocabSummary {
  return summarizeDashboardVocab(records.map(fillMissingWordDetails));
}
