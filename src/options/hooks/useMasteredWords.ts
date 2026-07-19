import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import {
  replaceKnownWords,
  setWordMastery,
} from "../../shared/mastered-words.ts";

interface MasteredWordsContextValue {
  masteredWords: Set<string>;
  toggleMastered: (word: string) => void;
}

const defaultValue: MasteredWordsContextValue = {
  masteredWords: new Set(),
  toggleMastered: () => {},
};

export const MasteredWordsContext = createContext<MasteredWordsContextValue>(defaultValue);

export function useMasteredWordsProvider(db: IDBDatabase | null) {
  const [masteredWords, setMasteredWords] = useState<Set<string>>(new Set());
  const setRef = useRef(masteredWords);
  setRef.current = masteredWords;

  // Load from chrome.storage.local on mount
  useEffect(() => {
    chrome.storage.local.get({ knownWords: [] }, (result) => {
      const next = new Set<string>();
      replaceKnownWords(next, result.knownWords);
      setMasteredWords(next);
    });

    const onChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (!changes.knownWords) return;
      const next = new Set<string>();
      replaceKnownWords(next, changes.knownWords.newValue);
      setMasteredWords(next);
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  const toggleMastered = useCallback(
    (word: string) => {
      const lower = word.toLowerCase();
      const current = setRef.current;
      const next = new Set(current);
      const wasMastered = current.has(lower);

      if (wasMastered) {
        next.delete(lower);
      } else {
        next.add(lower);
      }

      setMasteredWords(next);
      if (!db) return;
      void setWordMastery(db, chrome.storage.local, lower, !wasMastered)
        .then(setMasteredWords)
        .catch(() => setMasteredWords(current));
    },
    [db]
  );

  return { masteredWords, toggleMastered };
}

export function useMasteredWords(): MasteredWordsContextValue {
  return useContext(MasteredWordsContext);
}
