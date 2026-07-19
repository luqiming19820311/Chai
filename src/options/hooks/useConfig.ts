import { useState, useEffect, useCallback } from "react";
import type { BaitConfig, LLMMultiConfig } from "../../shared/types.ts";
import { DEFAULT_CONFIG, normalizeConfig } from "../../shared/types.ts";
import { loadStoredConfig, saveStoredConfig } from "../../shared/config-storage.ts";

export type LLMConfigUpdate =
  | Partial<LLMMultiConfig>
  | ((current: LLMMultiConfig) => Partial<LLMMultiConfig>);

export function useConfig() {
  const [config, setConfig] = useState<BaitConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadStoredConfig(chrome.storage.sync, chrome.storage.local)
      .then((stored) => {
        if (!cancelled) setConfig(stored);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const saveConfig = useCallback(async (partial: Partial<BaitConfig>) => {
    setConfig((prev) => {
      const updated = { ...prev, ...partial };
      if (partial.llm) {
        updated.llm = { ...prev.llm, ...partial.llm };
      }
      saveStoredConfig(chrome.storage.sync, chrome.storage.local, updated).catch(() => {});
      return updated;
    });
  }, []);

  const updateLLM = useCallback(async (update: LLMConfigUpdate) => {
    setConfig((prev) => {
      const partial = typeof update === "function" ? update(prev.llm) : update;
      const llm = { ...prev.llm, ...partial };
      if (partial.providers) {
        llm.providers = { ...prev.llm.providers, ...partial.providers };
      }
      const updated = { ...prev, llm };
      saveStoredConfig(chrome.storage.sync, chrome.storage.local, updated).catch(() => {});
      return updated;
    });
  }, []);

  return { config, loading, saveConfig, updateLLM };
}
