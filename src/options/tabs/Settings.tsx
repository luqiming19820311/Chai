import { useState, useCallback, useEffect } from "react";
import type { ProviderKey, LLMMultiConfig } from "../../shared/types.ts";
import { DEFAULT_PROVIDERS, PROVIDER_META, resolveLLMConfig } from "../../shared/types.ts";
import { chunkSentences } from "../../shared/llm-adapter.ts";
import { fetchProviderModels, selectAvailableModel } from "../../shared/provider-models.ts";
import { GlassCard } from "../components/GlassCard.tsx";
import { PROVIDER_INFO } from "../constants.ts";
import { selectActiveProvider } from "../logic.ts";
import { AppearanceSettings } from "../components/AppearanceSettings.tsx";
import type { AppearancePreference } from "../../shared/appearance.ts";

const PROVIDER_KEYS: ProviderKey[] = ["gemini", "chatgpt", "deepseek", "qwen", "kimi"];

const TEST_SENTENCE = "Although the project had been delayed by several unexpected issues, the team managed to deliver a working prototype on time.";

interface SettingsProps {
  config: { llm: LLMMultiConfig };
  configLoading: boolean;
  updateLLM: (partial: Partial<LLMMultiConfig>) => Promise<void>;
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
  const [activeProvider, setActiveProvider] = useState<ProviderKey>("gemini");
  const [verifyStatus, setVerifyStatus] = useState<Record<ProviderKey, "idle" | "checking" | "ok" | "error">>({
    gemini: "idle", chatgpt: "idle", deepseek: "idle", qwen: "idle", kimi: "idle",
  });
  const [verifyError, setVerifyError] = useState<string>("");
  const [availableModels, setAvailableModels] = useState<Record<ProviderKey, string[]>>(() => ({
    gemini: [...PROVIDER_INFO.gemini.models],
    chatgpt: [...PROVIDER_INFO.chatgpt.models],
    deepseek: [...PROVIDER_INFO.deepseek.models],
    qwen: [...PROVIDER_INFO.qwen.models],
    kimi: [...PROVIDER_INFO.kimi.models],
  }));
  const [modelCatalogStatus, setModelCatalogStatus] = useState<Record<ProviderKey, "idle" | "loading" | "ready">>({
    gemini: "idle", chatgpt: "idle", deepseek: "idle", qwen: "idle", kimi: "idle",
  });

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
    const providers = { ...config.llm.providers };
    providers[activeProvider] = { ...providers[activeProvider], apiKey: value };
    updateLLM({ providers });
    setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "idle" }));
    setVerifyError("");
  }, [activeProvider, config.llm.providers, updateLLM]);

  const handleModelChange = useCallback((value: string) => {
    const providers = { ...config.llm.providers };
    providers[activeProvider] = { ...providers[activeProvider], model: value };
    updateLLM({ providers });
    setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "idle" }));
  }, [activeProvider, config.llm.providers, updateLLM]);

  const handleVerify = useCallback(async () => {
    const pc = config.llm.providers[activeProvider] ?? DEFAULT_PROVIDERS[activeProvider];
    if (!pc.apiKey) {
      setVerifyError("请先填入 API Key");
      return;
    }

    setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "checking" }));
    setModelCatalogStatus((prev) => ({ ...prev, [activeProvider]: "loading" }));
    setVerifyError("");

    try {
      const models = await fetchProviderModels(activeProvider, pc.apiKey);
      const selectedModel = selectAvailableModel(pc.model, models);
      const providers = {
        ...config.llm.providers,
        [activeProvider]: { ...pc, model: selectedModel },
      };
      setAvailableModels((prev) => ({ ...prev, [activeProvider]: models }));
      setModelCatalogStatus((prev) => ({ ...prev, [activeProvider]: "ready" }));
      if (selectedModel !== pc.model) await updateLLM({ providers });

      // 端到端验证：使用目录确认过的模型走完整 chunkSentences 链路
      const llmConfig = resolveLLMConfig({
        activeProvider,
        providers,
      });
      const results = await chunkSentences([TEST_SENTENCE], llmConfig);

      if (!results || results.length === 0 || !results[0].chunked) {
        throw new Error("API 返回了空结果，请检查模型是否可用");
      }

      setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "ok" }));
    } catch (err) {
      setModelCatalogStatus((prev) => ({ ...prev, [activeProvider]: "idle" }));
      setVerifyStatus((prev) => ({ ...prev, [activeProvider]: "error" }));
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
  const models = availableModels[activeProvider];
  const catalogStatus = modelCatalogStatus[activeProvider];

  return (
    <>
      <div className="settings-section rv">
      <div className="settings-section-title">API Key</div>
      <GlassCard className="settings-card">
        <div className="settings-provider-row">
          {PROVIDER_KEYS.map((p) => (
            <button
              key={p}
              className={`settings-provider-btn ${activeProvider === p ? "active" : ""}`}
              onClick={() => handleProviderSwitch(p)}
              type="button"
            >
              {PROVIDER_INFO[p].label}
            </button>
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
              placeholder="填入你的 API Key"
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
        </GlassCard>
      </div>
      <AppearanceSettings
        appearance={appearance}
        onAppearanceChange={onAppearanceChange}
      />
    </>
  );
}
