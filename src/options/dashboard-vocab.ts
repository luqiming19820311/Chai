import type { VocabContextRecord, VocabRecord } from "../shared/types.ts";
import { fillMissingWordDetails } from "./word-details.ts";

export interface DashboardVocabRecord extends VocabRecord {
  contextDefinition?: string;
}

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

export function attachDashboardContextDefinitions(
  records: VocabRecord[],
  contexts: VocabContextRecord[],
): DashboardVocabRecord[] {
  const byVocabId = new Map<string, VocabContextRecord[]>();
  for (const context of contexts) {
    const existing = byVocabId.get(context.vocab_id) ?? [];
    existing.push(context);
    byVocabId.set(context.vocab_id, existing);
  }

  return records.map((record) => {
    const dictionaryDefinition = record.definition?.trim();
    const contextDefinition = (byVocabId.get(record.id) ?? [])
      .filter((context) => {
        const value = context.context_definition.trim();
        return value && value !== dictionaryDefinition;
      })
      .sort((a, b) => b.created_at - a.created_at)[0]
      ?.context_definition.trim();

    return contextDefinition ? { ...record, contextDefinition } : record;
  });
}
