import type { VocabRecord } from "../shared/types.ts";

export interface DailyReviewVocabGroups<T extends VocabRecord = VocabRecord> {
  newWords: T[];
  masteredWords: T[];
}

function localDayRange(now: number): [number, number] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return [start.getTime(), end.getTime()];
}

function isInRange(value: number | undefined, start: number, end: number): value is number {
  return value !== undefined && value >= start && value < end;
}

export function groupDailyReviewVocab<T extends VocabRecord>(
  records: T[],
  now = Date.now(),
): DailyReviewVocabGroups<T> {
  const [start, end] = localDayRange(now);
  const newWords = records
    .filter((record) => record.status !== "mastered" && isInRange(record.saved_at, start, end))
    .sort((a, b) => (b.saved_at ?? 0) - (a.saved_at ?? 0));
  const masteredWords = records
    .filter((record) => record.status === "mastered" && isInRange(record.mastered_at, start, end))
    .sort((a, b) => (b.mastered_at ?? 0) - (a.mastered_at ?? 0));
  return { newWords, masteredWords };
}
