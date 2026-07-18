import dictEntries from "../../data/dict-ecdict.json";
import lemmaEntries from "../../data/lemma-map.json";
import phoneticEntries from "../../data/word-phonetics.json";
import type { VocabRecord } from "../shared/types.ts";
import { getStemCandidates } from "../shared/vocab.ts";

export interface WordDetails {
  phonetic?: string;
  definition?: string;
}

const dictionary = dictEntries as Record<string, string>;
const lemmas = lemmaEntries as Record<string, string>;
const phonetics = phoneticEntries as Record<string, string>;

function detailCandidates(word: string): string[] {
  const lower = word.trim().toLowerCase();
  if (!lower) return [];
  return [...new Set([lower, lemmas[lower], ...getStemCandidates(lower)].filter(Boolean))];
}

export function lookupWordDetails(word: string): WordDetails {
  const candidates = detailCandidates(word);
  const phonetic = candidates.map((candidate) => phonetics[candidate]).find(Boolean);
  const definition = candidates.map((candidate) => dictionary[candidate]).find(Boolean);
  return {
    ...(phonetic ? { phonetic } : {}),
    ...(definition ? { definition } : {}),
  };
}

export function fillMissingWordDetails(record: VocabRecord): VocabRecord {
  if (record.phonetic && record.definition) return record;
  const details = lookupWordDetails(record.word);
  return {
    ...record,
    phonetic: record.phonetic || details.phonetic,
    definition: record.definition || details.definition,
  };
}
