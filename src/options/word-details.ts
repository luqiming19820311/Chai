import type { VocabRecord } from "../shared/types.ts";
import { getStemCandidates, loadLemmaMap } from "../shared/vocab.ts";
import { loadExtensionJson } from "../shared/extension-data.ts";

export interface WordDetails {
  phonetic?: string;
  definition?: string;
}

type WordDataLoader = (path: string) => Promise<unknown>;

let dictionary: Record<string, string> = {};
let lemmas: Record<string, string> = {};
let phonetics: Record<string, string> = {};
let initialization: Promise<void> | null = null;

export function initializeWordDetails(
  load: WordDataLoader = path => loadExtensionJson(path),
): Promise<void> {
  if (!initialization) {
    initialization = Promise.all([
      load("data/dict-ecdict.json"),
      load("data/lemma-map.json"),
      load("data/word-phonetics.json"),
    ]).then(([nextDictionary, nextLemmas, nextPhonetics]) => {
      dictionary = nextDictionary as Record<string, string>;
      lemmas = nextLemmas as Record<string, string>;
      phonetics = nextPhonetics as Record<string, string>;
      loadLemmaMap(lemmas);
    });
  }
  return initialization;
}

export function resetWordDetailsForTests(): void {
  dictionary = {};
  lemmas = {};
  phonetics = {};
  initialization = null;
}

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
