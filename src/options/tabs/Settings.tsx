import { useState, useCallback, useEffect } from "react";
import type { ProviderKey, LLMMultiConfig } from "../../shared/types.ts";
import {
  DEFAULT_PROVIDERS,
  PROVIDER_KEYS,
  PROVIDER_META,
  resolveLLMConfig,
} from "../../shared/types.ts";
import { testLLMConnection } from "../../shared/llm-connection.ts";
import {
  fetchProviderModels,
  loadProviderModelCatalog,
  mergeModelOptions,
  saveProviderModelCatalog,
  selectAvailableModel,
  updateModelCatalog,
  type ProviderModelCatalog,
} from "../../shared/provider-models.ts";
import { GlassCard } from "../components/GlassCard.tsx";
import { PROVIDER_GROUPS, PROVIDER_INFO } from "../constants.ts";
import { patchProviderConfig, selectActiveProvider } from "../logic.ts";
import { AppearanceSettings } from "../components/AppearanceSettings.tsx";
import type { AppearancePreference } from "../../shared/appearance.ts";
import type { LLMConfigUpdate } from "../hooks/useConfig.ts";
import { useShortcutSettings } from "../hooks/useShortcutSettings.ts";
import { KeyboardShortcutSettings } from "../components/KeyboardShortcutSettings.tsx";

function createProviderRecord<T>(value: T): Record<ProviderKey, T> {
  return Object.fromEntries(PROVIDER_KEYS.map(provider => [provider, value])) as Record<ProviderKey, T>;
}

let cachedModelCatalog = Object.fromEntries(
  PROVIDER_KEYS.map(provider => [provider, [...PROVIDER_INFO[provider].models]]),
) as ProviderModelCatalog;

interface SettingsProps {
  config: { llm: LLMMultiConfig };
  configLoading: boolean;
  updateLLM: (update: LLMConfigUpdate) => Promise<void>;
  appearance: AppearancePreference;
  onAppearanceChange: (value: AppearancePreference) => void;
}

export function Settings({
  config,
  configLoading: loading,
  updateLLM,
  appearance,
  onAppearanceChange,
}: SettingsProps) {
  const shortcutSettings = useShortcutSettings();
  const [activeProvider, setActiveProvider] = useState<ProviderKey>("gemini");
  const [verifyStatus, setVerifyStatus] = useState<Record<ProviderKey, "idle" | "checking" | "ok" | "error">>(
    () => createProviderRecord("idle"),
  );
  const [verifyError, setVerifyError] = useState<string>("");
  const [availableModels, setAvailableModels] = useState<ProviderModelCatalog>(() => cachedModelCatalog);
  const [modelCatalogStatus, setModelCatalogStatus] = useState<Record<ProviderKey, "idle" | "loading" | "ready">>(
    () => createProviderRecord("idle"),
  );

  useEffect(() => {
    let cancelled = false;
    loadProviderModelCatalog(chrome.storage.local, cachedModelCatalog).then((catalog) => {
      if (cancelled) return;
      cachedModelCatalog = catalog;
      setAvailableModels(catalog);
    });
    return () => { cancelled = true; };
  }, []);

  // Sync activeProvider from config once loaded
  useEffect(() => {
    setActiveProvider((current) =>
      selectActiveProvider(loading, config.llm.activeProvider, current)
    );
  }, [loading, config.llm.activeProvider]);

  const handleProviderSwitch = useCallback((p: ProviderKey) => {
    setActiveProvider(p);
    updateLLM({ activeProvider: p });
  }, [updateLLM]);

  const handleKeyChange = useCallback((value: string) => {
    updateLLM((current) => ({
      providers: patchProviderConfig(current.providers, activeProvider, { apiKey: value }),
    }));
    setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "idle" }));
    setVerifyError("");
  }, [activeProvider, updateLLM]);

  const handleModelChange = useCallback((value: string) => {
    updateLLM((current) => ({
      providers: patchProviderConfig(current.providers, activeProvider, { model: value }),
    }));
    setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "idle" }));
  }, [activeProvider, updateLLM]);

  const handleVerify = useCallback(async () => {
    const provider = activeProvider;
    const pc = config.llm.providers[provider] ?? DEFAULT_PROVIDERS[provider];
    if (!pc.apiKey) {
      setVerifyError("请先填入 API Key");
      return;
    }

    setVerifyStatus((prev) => ({ ...prev, [provider]: "checking" }));
    setModelCatalogStatus((prev) => ({ ...prev, [provider]: "loading" }));
    setVerifyError("");

    try {
      const models = PROVIDER_META[provider].modelCatalog === "remote"
        ? await fetchProviderModels(provider, pc.apiKey)
        : [...PROVIDER_INFO[provider].models];
      const selectedModel = selectAvailableModel(pc.model, models);
      const providers = {
        ...config.llm.providers,
        [provider]: { ...pc, model: selectedModel },
      };
      const updatedCatalog = updateModelCatalog(cachedModelCatalog, provider, models);
      cachedModelCatalog = updatedCatalog;
      setAvailableModels(updatedCatalog);
      await saveProviderModelCatalog(chrome.storage.local, updatedCatalog).catch(() => {});
      setModelCatalogStatus((prev) => ({ ...prev, [provider]: "ready" }));
      if (selectedModel !== pc.model) {
        await updateLLM((current) => ({
          providers: patchProviderConfig(current.providers, provider, { model: selectedModel }),
        }));
      }

      // 用目录确认过的模型发送最小生成请求，验证模型权限而不执行完整句子分析。
      const llmConfig = resolveLLMConfig({
        activeProvider: provider,
        providers,
      });
      await testLLMConnection(provider, llmConfig);
      setVerifyStatus((prev) => ({ ...prev, [provider]: "ok" }));
    } catch (err) {
      setModelCatalogStatus((prev) => ({ ...prev, [provider]: "idle" }));
      setVerifyStatus((prev) => ({ ...prev, [provider]: "error" }));
      const msg = err instanceof Error ? err.message : "连接失败";
      // 友好化常见错误
      if (msg.includes("401") || msg.includes("403") || msg.includes("PERMISSION_DENIED")) {
        setVerifyError("API Key 无效");
      } else if (msg.includes("404") || msg.includes("not found")) {
        setVerifyError("模型不存在，请换一个模型试试");
      } else {
        setVerifyError(msg);
      }
    }
  }, [activeProvider, config.llm.providers, updateLLM]);

  if (loading) return null;

  const currentProviderConfig = config.llm.providers[activeProvider] ?? DEFAULT_PROVIDERS[activeProvider];
  const providerInfo = PROVIDER_INFO[activeProvider];
  const status = verifyStatus[activeProvider];
  const models = mergeModelOptions(currentProviderConfig.model, availableModels[activeProvider]);
  const catalogStatus = modelCatalogStatus[activeProvider];

  return (
    <>
      <div className="settings-section rv">
      <div className="settings-section-title">API Key</div>
      <GlassCard className="settings-card">
        <div className="settings-provider-list">
          {PROVIDER_GROUPS.map((group, index) => (
            <div className="settings-provider-row" data-provider-group={index} key={index}>
              {group.map((provider) => (
                <button
                  key={provider}
                  className={`settings-provider-btn ${activeProvider === provider ? "active" : ""}`}
                  data-provider={provider}
                  onClick={() => handleProviderSwitch(provider)}
                  type="button"
                >
                  <span>{PROVIDER_INFO[provider].label}</span>
                  {PROVIDER_META[provider].subscription && (
                    <span className="settings-provider-badge">订阅</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="settings-row" style={{ borderBottom: "none", paddingTop: 8 }}>
          <div>
            <div className="settings-label">{providerInfo.label} API Key</div>
            <div className="settings-desc">你的 Key 只存在本地，不会上传到任何地方</div>
          </div>
          <div className="settings-key-row">
            <input
              className="settings-input"
              type="password"
              value={currentProviderConfig.apiKey}
              onChange={(e) => handleKeyChange(e.target.value)}
              placeholder={providerInfo.keyPlaceholder}
              style={{ width: 240 }}
            />
            <button
              className="settings-verify-btn"
              onClick={handleVerify}
              disabled={status === "checking"}
              type="button"
            >
              {status === "checking" ? "验证中..." : "测试连接"}
            </button>
          </div>
        </div>
        {(status === "ok" || status === "error") && (
          <div className={`settings-verify-result ${status}`}>
            {status === "ok" ? "✓ 连接成功" : `✗ ${verifyError}`}
          </div>
        )}
        <div className="settings-row" style={{ paddingTop: 4 }}>
          <div>
            <div className="settings-label">模型</div>
          </div>
          <select
            className="settings-select"
            value={currentProviderConfig.model}
            onChange={(e) => handleModelChange(e.target.value)}
            style={{ minWidth: 180 }}
          >
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div className="settings-model-info">
          {catalogStatus === "loading"
            ? "正在从官方接口拉取最新模型..."
            : catalogStatus === "ready"
              ? `已更新 ${models.length} 个可用文本模型。`
              : providerInfo.hint}
        </div>
        {providerInfo.subscriptionNotice && (
          <div className="settings-subscription-notice" role="note">
            {providerInfo.subscriptionNotice}
          </div>
        )}
        </GlassCard>
      </div>
      <AppearanceSettings
        appearance={appearance}
        onAppearanceChange={onAppearanceChange}
      />
      <KeyboardShortcutSettings
        settings={shortcutSettings.settings}
        loading={shortcutSettings.loading}
        onSave={shortcutSettings.saveShortcut}
      />
    </>
  );
}
