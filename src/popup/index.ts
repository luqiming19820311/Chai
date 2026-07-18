import type { BaitConfig, Message, VocabLevel } from "../shared/types.ts";
import { bindAppearance } from "../shared/appearance.ts";
import {
  ASSIST_MODES,
  DISPLAY_MODES,
  VOCAB_OPTIONS,
  configToAssistMode,
  intensityToDisplayMode,
  type AssistModeKey,
  type DisplayModeKey,
} from "./model.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const body = document.body;
const headerPower = $<HTMLButtonElement>("header-power");
const disabledPower = $<HTMLButtonElement>("disabled-power");
const actionButton = $<HTMLButtonElement>("action-btn");
const actionText = $("action-text");
const siteDomain = $("site-domain");
const siteToggle = $<HTMLInputElement>("site-toggle");
const assistHint = $("assist-hint");
const modeDescription = $("mode-description");
const preview = $("preview");
const vocabSelect = $<HTMLSelectElement>("vocab-select");
const moreSettings = $<HTMLAnchorElement>("more-settings");

let currentTab: chrome.tabs.Tab | null = null;
let currentHostname = "";
let globalEnabled = true;
let siteEnabled = true;
let isChunking = false;

function sendMessage(message: Message): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}

function renderGlobalState(): void {
  body.classList.toggle("is-disabled", !globalEnabled);
  headerPower.setAttribute("aria-label", globalEnabled ? "关闭掰it" : "启动掰it");
}

function renderPageState(): void {
  actionButton.classList.toggle("is-on", isChunking);
  actionButton.classList.toggle("is-off", !isChunking);
  actionText.textContent = isChunking ? "显示原文" : "掰it";
  actionButton.disabled = !siteEnabled;
  siteToggle.checked = siteEnabled;
}

function renderAssistMode(key: AssistModeKey): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-assist]")) {
    button.classList.toggle("active", button.dataset.assist === key);
  }
  assistHint.textContent = ASSIST_MODES.find(mode => mode.key === key)!.hint;
}

function renderDisplayMode(key: DisplayModeKey): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-display]")) {
    button.classList.toggle("active", button.dataset.display === key);
  }
  const mode = DISPLAY_MODES[key];
  modeDescription.textContent = mode.description;
  preview.className = `display-preview mode-${key}`;
  preview.innerHTML = mode.html;
}

function populateVocabularyOptions(selected: VocabLevel): void {
  vocabSelect.replaceChildren(...VOCAB_OPTIONS.map(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === selected;
    return option;
  }));
}

async function refreshTabState(): Promise<void> {
  if (!currentTab?.id || !currentHostname) return;
  const result = await sendMessage({
    type: "getTabState",
    tabId: currentTab.id,
    hostname: currentHostname,
  }) as { state: "active" | "paused" | "disabled" };
  siteEnabled = result.state !== "disabled" || !globalEnabled;
  isChunking = result.state === "active";
  renderPageState();
}

async function toggleGlobal(): Promise<void> {
  globalEnabled = !globalEnabled;
  await sendMessage({ type: "setGlobalEnabled", enabled: globalEnabled });
  renderGlobalState();
  if (globalEnabled) await refreshTabState();
}

async function init(): Promise<void> {
  await bindAppearance();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab ?? null;
  if (tab?.url) {
    try { currentHostname = new URL(tab.url).hostname; } catch { currentHostname = ""; }
  }
  siteDomain.textContent = currentHostname || "—";

  const config = await sendMessage({ type: "getConfig" }) as BaitConfig;
  globalEnabled = config.globalEnabled;
  siteEnabled = !config.disabledSites.includes(currentHostname);
  renderGlobalState();
  renderAssistMode(configToAssistMode(config.sensitivity));
  renderDisplayMode(intensityToDisplayMode(config.chunkIntensity));
  populateVocabularyOptions(config.vocabLevel);
  await refreshTabState();
}

headerPower.addEventListener("click", toggleGlobal);
disabledPower.addEventListener("click", toggleGlobal);

actionButton.addEventListener("click", async () => {
  if (!siteEnabled || !currentTab?.id) return;
  isChunking = !isChunking;
  await sendMessage({ type: isChunking ? "resumeTab" : "pauseTab", tabId: currentTab.id });
  renderPageState();
});

siteToggle.addEventListener("change", async () => {
  if (!currentHostname) return;
  const result = await sendMessage({
    type: "toggleSite",
    hostname: currentHostname,
  }) as { enabled: boolean };
  siteEnabled = result.enabled;
  isChunking = result.enabled;
  renderPageState();
});

document.querySelector("#assist-control")?.addEventListener("click", async event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-assist]");
  if (!button) return;
  const key = button.dataset.assist as AssistModeKey;
  const mode = ASSIST_MODES.find(item => item.key === key)!;
  renderAssistMode(key);
  await sendMessage({ type: "updateConfig", config: mode.config });
});

document.querySelector("#display-control")?.addEventListener("click", async event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-display]");
  if (!button) return;
  const key = button.dataset.display as DisplayModeKey;
  renderDisplayMode(key);
  await sendMessage({
    type: "updateConfig",
    config: { chunkIntensity: DISPLAY_MODES[key].intensity },
  });
});

vocabSelect.addEventListener("change", async () => {
  await sendMessage({
    type: "updateConfig",
    config: { vocabLevel: vocabSelect.value as VocabLevel },
  });
});

moreSettings.addEventListener("click", event => {
  event.preventDefault();
  chrome.runtime.openOptionsPage();
});

void init();
