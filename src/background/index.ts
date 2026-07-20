/**
 * Background Service Worker
 *
 * 职责：
 * 1. 接收 Content Script 的分块请求
 * 2. 查 IndexedDB 缓存，命中直接返回
 * 3. 未命中的句子调 LLM API
 * 4. 结果写入缓存后返回
 * 5. 管理配置和站点开关
 */

import type { Message, BaitConfig, ChunkResult, PatternKey } from "../shared/types.ts";
import { resolveLLMConfig } from "../shared/types.ts";
import { loadStoredConfig, saveStoredConfig } from "../shared/config-storage.ts";
import { getCachedBatch, setCacheBatch } from "../shared/cache.ts";
import { chunkSentences, analyzeSentenceFull } from "../shared/llm-adapter.ts";
import { ChunkBatchQueue } from "./batch-queue.ts";
import { resolveTabState } from "./tab-state.ts";
import { handleWordAnalysis } from "./word-analysis-handler.ts";
import { handleSentenceStructureAnalysis } from "./sentence-structure-handler.ts";
import { LatestRequest } from "./latest-request.ts";
import { analyzeWord } from "../shared/word-analysis.ts";
import { analyzeSentenceStructure } from "../shared/sentence-structure-analysis.ts";
import { savePendingSentenceWithVocabulary } from "./save-sentence.ts";
import { setWordMastery } from "../shared/mastered-words.ts";
import { getLocalDateKey } from "../shared/local-date.ts";
import {
  openDB as openDataDB,
  pendingSentenceDAO,
  learningRecordDAO,
  recordVocabEncounter,
  saveVocabWord,
  vocabDAO,
} from "../shared/db.ts";

// ========== 配置管理 ==========

async function getConfig(): Promise<BaitConfig> {
  return loadStoredConfig(chrome.storage.sync, chrome.storage.local);
}

async function updateConfig(partial: Partial<BaitConfig>): Promise<BaitConfig> {
  const current = await getConfig();
  const updated = { ...current, ...partial };
  if (partial.llm) {
    updated.llm = { ...current.llm, ...partial.llm };
  }
  await saveStoredConfig(chrome.storage.sync, chrome.storage.local, updated);
  return updated;
}

async function resolveStateForTab(
  tabId: number,
  url: string,
  config: BaitConfig,
) {
  const hostname = getHostname(url);
  const siteEnabled = !!hostname && !config.disabledSites.includes(hostname);
  return resolveTabState(config.globalEnabled, siteEnabled, await isTabPaused(tabId));
}

async function syncTabRuntimeState(
  tab: chrome.tabs.Tab,
  config: BaitConfig,
): Promise<void> {
  if (!tab.id || !tab.url) return;
  const state = await resolveStateForTab(tab.id, tab.url, config);
  updateIcon(tab.id, state === "active");
  if (state === "active") {
    chrome.tabs.sendMessage(tab.id, { type: "activate" }).catch(() => {});
  } else {
    chrome.tabs.sendMessage(tab.id, { type: "deactivate" }).catch(() => {});
  }
}

async function setGlobalEnabled(enabled: boolean): Promise<BaitConfig> {
  const config = await updateConfig({ globalEnabled: enabled });
  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.map(tab => syncTabRuntimeState(tab, config)));
  return config;
}

// ========== 站点开关 ==========

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

async function isSiteEnabled(hostname: string): Promise<boolean> {
  const config = await getConfig();
  return !config.disabledSites.includes(hostname);
}

async function toggleSite(hostname: string): Promise<{ enabled: boolean; disabledSites: string[] }> {
  const config = await getConfig();
  const index = config.disabledSites.indexOf(hostname);
  let enabled: boolean;

  if (index >= 0) {
    config.disabledSites.splice(index, 1);
    enabled = true;
  } else {
    config.disabledSites.push(hostname);
    enabled = false;
  }

  await chrome.storage.sync.set({ disabledSites: config.disabledSites });
  return { enabled, disabledSites: config.disabledSites };
}

/** 切换工具栏图标：带绿点(启用) / 无绿点(禁用) */
async function updateIcon(tabId: number, active: boolean): Promise<void> {
  const suffix = active ? "-on" : "";
  try {
    await chrome.action.setIcon({
      path: {
        16: `icons/icon16${suffix}.png`,
        48: `icons/icon48${suffix}.png`,
        128: `icons/icon128${suffix}.png`,
      },
      tabId,
    });
  } catch {
    // tab 可能已关闭，静默忽略
  }
}

// ========== Tab 暂停状态 ==========

const PAUSED_TABS_KEY = "pausedTabIds";
let pausedTabsPromise: Promise<Set<number>> | null = null;

async function getPausedTabs(): Promise<Set<number>> {
  if (!pausedTabsPromise) {
    pausedTabsPromise = chrome.storage.session.get(PAUSED_TABS_KEY).then(data => {
      const stored = data[PAUSED_TABS_KEY];
      return new Set(Array.isArray(stored) ? stored.filter(Number.isInteger) as number[] : []);
    });
  }
  return pausedTabsPromise;
}

async function isTabPaused(tabId: number): Promise<boolean> {
  return (await getPausedTabs()).has(tabId);
}

async function setTabPaused(tabId: number, paused: boolean): Promise<void> {
  const pausedTabs = await getPausedTabs();
  if (paused) pausedTabs.add(tabId);
  else pausedTabs.delete(tabId);
  await chrome.storage.session.set({ [PAUSED_TABS_KEY]: [...pausedTabs] });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  void setTabPaused(tabId, false);
});

// ========== 请求合并 ==========

function createFallbackResult(sentence: string): ChunkResult {
  return {
    original: sentence,
    chunked: sentence,
    isSimple: true,
    newWords: [],
  };
}

const chunkQueue = new ChunkBatchQueue<ChunkResult>(
  async sentences => {
    const config = await getConfig();
    const llmConfig = resolveLLMConfig(config.llm);
    if (!llmConfig.apiKey) throw new Error("API key 未配置");
    const results = await chunkSentences(sentences, llmConfig);

    const cachePairs = results.map((r, i) => ({
      sentence: sentences[i],
      result: r,
    }));
    void setCacheBatch(cachePairs);
    void updateDailyStats(results.filter(r => !r.isSimple).length);
    return results;
  },
  createFallbackResult,
);

const latestInteractiveRequest = new LatestRequest();

function interactiveRequestKey(sender: chrome.runtime.MessageSender): string {
  return sender.tab?.id === undefined ? "extension" : `tab:${sender.tab.id}`;
}

// ========== 统计 ==========

async function updateDailyStats(chunkedCount: number): Promise<void> {
  const today = getLocalDateKey();
  const data = await chrome.storage.local.get({ statsDate: "", todayChunked: 0 });
  if (data.statsDate !== today) {
    await chrome.storage.local.set({ statsDate: today, todayChunked: chunkedCount });
  } else {
    await chrome.storage.local.set({
      todayChunked: (data.todayChunked as number) + chunkedCount,
    });
  }
}

// ========== IndexedDB 连接 ==========

let bgDb: IDBDatabase | null = null;

async function getDB(): Promise<IDBDatabase> {
  if (bgDb) return bgDb;
  bgDb = await openDataDB();
  bgDb.onclose = () => { bgDb = null; };
  return bgDb;
}

// ========== 分析批处理 ==========

async function processAnalysisBatch(sentenceIds: string[]): Promise<void> {
  const db = await getDB();
  const config = await getConfig();
  const llmConfig = resolveLLMConfig(config.llm);

  if (!llmConfig.apiKey) {
    for (const pendingId of sentenceIds) {
      chrome.runtime.sendMessage({
        type: "sentenceAnalysisFailed",
        pendingId,
        error: "API key 未配置",
      }).catch(() => {});
    }
    return;
  }

  for (let i = 0; i < sentenceIds.length; i++) {
    const id = sentenceIds[i];

    try {
      const pending = await pendingSentenceDAO.getById(db, id);
      if (!pending || pending.analyzed) continue;

      // 防止 service worker 重启导致重复分析
      const existing = await learningRecordDAO.getBySentence(db, pending.text);
      if (existing) {
        await pendingSentenceDAO.markAnalyzed(db, id);
        chrome.runtime.sendMessage({
          type: "sentenceAnalyzed",
          pendingId: id,
          learningRecord: existing,
        }).catch(() => {});
        continue;
      }

      const result = await analyzeSentenceFull(pending.text, llmConfig);

      const lr = await learningRecordDAO.add(db, {
        sentence: pending.text,
        chunked: result.chunked,
        sentence_analysis: result.sentence_analysis,
        expression_tips: result.expression_tips,
        pattern_key: result.pattern_key as PatternKey,
        new_words: result.new_words,
        source_url: pending.source_url,
        llm_provider: config.llm.activeProvider,
      });

      for (const newWord of result.new_words) {
        const word = newWord.word.trim().toLowerCase();
        if (!word) continue;
        const existingVocab = await vocabDAO.getByWord(db, word);
        if (existingVocab) {
          await vocabDAO.update(db, existingVocab.id, {
            definition: newWord.definition || existingVocab.definition,
          });
        } else {
          await recordVocabEncounter(db, {
            word,
            definition: newWord.definition,
            sentence: pending.text,
            sourceUrl: pending.source_url,
          });
        }
      }

      await pendingSentenceDAO.markAnalyzed(db, id);

      chrome.runtime.sendMessage({
        type: "sentenceAnalyzed",
        pendingId: id,
        learningRecord: lr,
      }).catch(() => {});
    } catch (err) {
      chrome.runtime.sendMessage({
        type: "sentenceAnalysisFailed",
        pendingId: id,
        error: err instanceof Error ? err.message : "Unknown error",
      }).catch(() => {});
    }

    // 每条之间加 500ms 间隔，避免 API 限流
    if (i < sentenceIds.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
}

// ========== 消息监听 ==========

chrome.runtime.onMessage.addListener(
  (message: Message, sender, sendResponse) => {
    handleMessage(message, sender).then((result) => {
      try { sendResponse(result); } catch { /* tab 可能已关闭 */ }
    });
    return true;
  }
);

async function handleMessage(
  message: Message,
  sender: chrome.runtime.MessageSender
): Promise<unknown> {
  switch (message.type) {
    case "chunk": {
      const { sentences } = message;

      // 1. 先查缓存
      const cached = await getCachedBatch(sentences);
      const uncached = sentences.filter(s => !cached.has(s));

      // 2. 缓存全命中
      if (uncached.length === 0) {
        return { results: sentences.map(s => cached.get(s)!) };
      }

      // 3. 未命中的加入批量队列
      const apiResults = await Promise.all(
        uncached.map(s => chunkQueue.add(s))
      );

      // 4. 合并
      const apiResultMap = new Map<string, ChunkResult>();
      uncached.forEach((s, i) => apiResultMap.set(s, apiResults[i]));

      return {
        results: sentences.map(s => cached.get(s) ?? apiResultMap.get(s)!),
      };
    }

    case "checkActive": {
      const tabId = sender.tab?.id;
      const tabUrl = sender.tab?.url ?? "";
      const hostname = getHostname(tabUrl);
      const config = await getConfig();
      const siteOn = hostname ? !config.disabledSites.includes(hostname) : false;
      const paused = tabId !== undefined && await isTabPaused(tabId);
      const active = resolveTabState(config.globalEnabled, siteOn, paused) === "active";
      if (tabId !== undefined) updateIcon(tabId, active);
      return { active };
    }

    case "toggleSite": {
      const { hostname } = message;
      const result = await toggleSite(hostname);

      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.id && tab.url) {
          const tabHost = getHostname(tab.url);
          if (tabHost === hostname) {
            await setTabPaused(tab.id, false);
            const config = await getConfig();
            const active = config.globalEnabled && result.enabled;
            updateIcon(tab.id, active);
            chrome.tabs.sendMessage(tab.id, {
              type: active ? "activate" : "deactivate",
            }).catch(() => {});
          }
        }
      }

      return { enabled: result.enabled, disabledSites: result.disabledSites };
    }

    case "pauseTab": {
      const { tabId } = message;
      await setTabPaused(tabId, true);
      updateIcon(tabId, false);
      chrome.tabs.sendMessage(tabId, { type: "pause" }).catch(() => {});
      return { ok: true };
    }

    case "resumeTab": {
      const { tabId } = message;
      await setTabPaused(tabId, false);
      updateIcon(tabId, true);
      chrome.tabs.sendMessage(tabId, { type: "resume" }).catch(() => {});
      return { ok: true };
    }

    case "getTabState": {
      const { tabId, hostname } = message;
      const config = await getConfig();
      const enabled = hostname ? !config.disabledSites.includes(hostname) : false;
      return {
        state: resolveTabState(config.globalEnabled, enabled, await isTabPaused(tabId)),
      };
    }

    case "hasApiKey": {
      const cfg = await getConfig();
      const llmCfg = resolveLLMConfig(cfg.llm);
      return { hasKey: !!llmCfg.apiKey };
    }

    case "getConfig":
      return getConfig();

    case "updateConfig":
      return updateConfig(message.config);

    case "setGlobalEnabled":
      return setGlobalEnabled(message.enabled);

    case "analyzeWord": {
      return latestInteractiveRequest.run(interactiveRequestKey(sender), async signal => {
        const config = await getConfig();
        return handleWordAnalysis({
          word: message.word,
          lemma: message.lemma,
          definition: message.definition,
          sentence: message.sentence,
        }, config, analyzeWord, signal);
      });
    }

    case "analyzeSentenceStructure": {
      return latestInteractiveRequest.run(interactiveRequestKey(sender), async signal => {
        const config = await getConfig();
        return handleSentenceStructureAnalysis(
          message.sentence,
          config,
          analyzeSentenceStructure,
          signal,
        );
      });
    }

    case "addToVocab": {
      const db = await getDB();
      await saveVocabWord(db, {
        word: message.word,
        definition: message.definition,
        contextDefinition: message.explanation,
        sentence: message.sentence,
        sourceUrl: message.sourceUrl,
      });
      return { ok: true };
    }

    case "markMastered": {
      const db = await getDB();
      await setWordMastery(db, chrome.storage.local, message.word, true);
      return { ok: true };
    }

    case "saveSentence": {
      try {
        const db = await getDB();
        const saved = await savePendingSentenceWithVocabulary(db, {
          text: message.text,
          source_url: message.source_url,
          source_hostname: message.source_hostname,
          manual: message.manual,
          new_words: message.new_words,
        });
        return { ok: true, saved };
      } catch {
        return { ok: true, saved: false };
      }
    }

    case "analyzeSentences": {
      const { sentenceIds } = message;
      // 立即返回，异步处理
      processAnalysisBatch(sentenceIds).catch(() => {});
      return { ok: true };
    }

    default:
      return { error: "Unknown message type" };
  }
}

// ========== Badge 更新 ==========

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab.url) {
      const config = await getConfig();
      const active = await resolveStateForTab(activeInfo.tabId, tab.url, config) === "active";
      updateIcon(activeInfo.tabId, active);
    }
  } catch {
    // tab 可能已关闭，静默忽略
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) {
    const config = await getConfig();
    const active = await resolveStateForTab(tabId, tab.url, config) === "active";
    updateIcon(tabId, active);
  }
});
