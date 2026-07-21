import { useState, useEffect, useCallback } from "react";
import { NavBar } from "./components/NavBar.tsx";
import { WordTooltip } from "./components/WordTooltip.tsx";
import { Dashboard, type DashboardVocabView } from "./tabs/Dashboard.tsx";
import { DailyReview } from "./tabs/DailyReview.tsx";
import { Settings } from "./tabs/Settings.tsx";
import { useDB } from "./hooks/useDB.ts";
import { useConfig } from "./hooks/useConfig.ts";
import { useOnboardingState } from "./hooks/useOnboardingState.ts";
import { useAppearance } from "./hooks/useAppearance.ts";
import { MasteredWordsContext, useMasteredWordsProvider } from "./hooks/useMasteredWords.ts";

export type TabKey = "dashboard" | "review" | "settings";

const TABS: TabKey[] = ["dashboard", "review", "settings"];

function getTabFromHash(): TabKey {
  const hash = window.location.hash.slice(1);
  if (TABS.includes(hash as TabKey)) return hash as TabKey;
  return "dashboard";
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>(getTabFromHash);
  // Increment key on tab change to retrigger stagger animation
  const [tabKey, setTabKey] = useState(0);
  const [dashboardVocabView, setDashboardVocabView] = useState<DashboardVocabView | null>(null);

  // Lifted state: DB and config
  const db = useDB();
  const { config, loading: configLoading, saveConfig, updateLLM } = useConfig();
  const onboarding = useOnboardingState(db, config, configLoading);
  const { preference: appearance, setPreference: setAppearance } = useAppearance();

  // Per-tab isExample — 只要有采集到的数据就不是示例
  const dashboardIsExample = onboarding.mode === "example";

  const masteredWordsValue = useMasteredWordsProvider(db);

  const handleTabChange = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    setTabKey((k) => k + 1);
    window.location.hash = tab;
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(getTabFromHash());
      setTabKey((k) => k + 1);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <>
      <div className="noise" />
      <div className="ambience" />
      <div className="inner">
        <MasteredWordsContext.Provider value={masteredWordsValue}>
          <NavBar activeTab={activeTab} onTabChange={handleTabChange} />

          <div style={{ position: "relative" }}>
            <div className={`tab-panel ${activeTab === "dashboard" ? "active" : ""}`}>
              {activeTab === "dashboard" && (
                <Dashboard
                  key={tabKey}
                  db={db}
                  isExample={dashboardIsExample}
                  pendingCount={onboarding.pendingCount}
                  hasApi={onboarding.hasApi}
                  vocabView={dashboardVocabView}
                  onVocabViewChange={setDashboardVocabView}
                  onGoToReview={() => handleTabChange("review")}
                  onGoToSettings={() => handleTabChange("settings")}
                />
              )}
            </div>
            <div className={`tab-panel ${activeTab === "review" ? "active" : ""}`}>
              {activeTab === "review" && <DailyReview key={tabKey} db={db} />}
            </div>
            <div className={`tab-panel ${activeTab === "settings" ? "active" : ""}`}>
              {activeTab === "settings" && (
                <Settings
                  key={tabKey}
                  config={config}
                  configLoading={configLoading}
                  updateLLM={updateLLM}
                  appearance={appearance}
                  onAppearanceChange={setAppearance}
                />
              )}
            </div>
          </div>

          <WordTooltip />
        </MasteredWordsContext.Provider>
      </div>
    </>
  );
}
