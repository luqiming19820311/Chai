import { createServer } from "node:http";
import { existsSync } from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";

const extensionPath = path.resolve("dist");
const testApiKey = "acceptance-test-key";
const macChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const executablePath = process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined);

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`  ✓ ${message}`);
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const server = createServer((_request, response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(`<!doctype html>
    <html lang="en">
      <head><title>掰it acceptance fixture</title></head>
      <body><main id="content"><p>This initial paragraph contains enough English words to verify that the extension scans ordinary local web pages without depending on an external website.</p></main></body>
    </html>`);
});

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("Failed to start fixture server");

let browser;
try {
  browser = await puppeteer.launch({
    headless: false,
    executablePath,
    pipe: true,
    enableExtensions: [extensionPath],
    args: [
      "--no-first-run",
      "--no-default-browser-check",
    ],
  });

  const workerTarget = await browser.waitForTarget(
    target => target.type() === "service_worker" && target.url().includes("background.js"),
    { timeout: 15_000 },
  );
  const worker = await workerTarget.worker();
  if (!worker) throw new Error("Service Worker target has no worker");
  const extensionId = new URL(workerTarget.url()).hostname;
  assert(Boolean(extensionId), "Service Worker 启动并取得扩展 ID");

  console.log("\n[Content Script]");
  const contentPage = await browser.newPage();
  await contentPage.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: "domcontentloaded" });
  await contentPage.waitForSelector("#enlearn-styles", { timeout: 5_000 });
  assert(await contentPage.$(".enlearn-tooltip") !== null, "样式与 Tooltip 正常注入");

  await contentPage.evaluate(() => {
    const paragraph = document.createElement("p");
    paragraph.id = "dynamic-paragraph";
    paragraph.textContent = "Although the initial implementation looked straightforward, the integration phase revealed several unexpected compatibility problems that required additional debugging effort from the engineering team.";
    document.querySelector("#content")?.appendChild(paragraph);
  });
  await contentPage.waitForFunction(() => {
    const paragraph = document.querySelector("#dynamic-paragraph");
    return paragraph?.classList.contains("enlearn-original-hidden") ||
      paragraph?.hasAttribute("data-enlearn-trigger");
  }, { timeout: 5_000 });
  assert(true, "MutationObserver 会处理动态插入的局部内容");

  const contentTabId = await worker.evaluate(async url => {
    const tabs = await chrome.tabs.query({});
    return tabs.find(tab => tab.url === url)?.id;
  }, contentPage.url());
  if (typeof contentTabId !== "number") throw new Error("Cannot locate content tab");

  const popupPage = await browser.newPage();
  await popupPage.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: "domcontentloaded" });
  await popupPage.waitForSelector("#action-btn");

  const initialState = await popupPage.evaluate(
    async ({ tabId, hostname }) => chrome.runtime.sendMessage({ type: "getTabState", tabId, hostname }),
    { tabId: contentTabId, hostname: "127.0.0.1" },
  );
  assert(initialState.state === "active", "页面初始状态为 active");

  await popupPage.evaluate(tabId => chrome.runtime.sendMessage({ type: "pauseTab", tabId }), contentTabId);
  await contentPage.waitForFunction(() => {
    const chunk = document.querySelector(".enlearn-chunked");
    const trigger = document.querySelector(".enlearn-trigger");
    return (chunk && getComputedStyle(chunk).display === "none") ||
      (trigger && getComputedStyle(trigger).display === "none");
  });
  assert(true, "暂停会隐藏拆分内容或手动触发器");

  await popupPage.evaluate(tabId => chrome.runtime.sendMessage({ type: "resumeTab", tabId }), contentTabId);
  await wait(500);
  const resumedState = await popupPage.evaluate(
    async ({ tabId, hostname }) => chrome.runtime.sendMessage({ type: "getTabState", tabId, hostname }),
    { tabId: contentTabId, hostname: "127.0.0.1" },
  );
  assert(resumedState.state === "active", "恢复后页面状态回到 active");

  await popupPage.evaluate(hostname => chrome.runtime.sendMessage({ type: "toggleSite", hostname }), "127.0.0.1");
  await popupPage.evaluate(hostname => chrome.runtime.sendMessage({ type: "toggleSite", hostname }), "127.0.0.1");
  const reenabledState = await popupPage.evaluate(
    async ({ tabId, hostname }) => chrome.runtime.sendMessage({ type: "getTabState", tabId, hostname }),
    { tabId: contentTabId, hostname: "127.0.0.1" },
  );
  assert(reenabledState.state === "active", "站点禁用再启用不会遗留 paused 状态");

  console.log("\n[Popup]");
  const popupElements = await popupPage.evaluate(() => ({
    action: Boolean(document.querySelector("#action-btn")),
    siteToggle: Boolean(document.querySelector("#site-toggle")),
    slider: Boolean(document.querySelector("#assist-slider")),
    displayModes: document.querySelectorAll("#seg-control .seg-btn").length,
  }));
  assert(popupElements.action && popupElements.siteToggle && popupElements.slider, "Popup 核心控件正常渲染");
  assert(popupElements.displayModes === 3, "Popup 显示方式包含 3 个选项");

  console.log("\n[Options 与敏感配置存储]");
  const optionsPage = await browser.newPage();
  await optionsPage.goto(`chrome-extension://${extensionId}/options.html#settings`, { waitUntil: "domcontentloaded" });
  await optionsPage.waitForSelector(".settings-input");
  const navLabels = await optionsPage.$$eval(".nav-item", items => items.map(item => item.textContent?.trim()));
  assert(navLabels.join(",") === "总览,每日回味,难句集,设置", "Options 四个导航项正常渲染");
  assert(await optionsPage.$$eval(".settings-provider-btn", buttons => buttons.length) === 5, "设置页显示 5 个 Provider");

  await optionsPage.type(".settings-input", testApiKey);
  await optionsPage.waitForFunction(key => {
    const input = document.querySelector(".settings-input");
    return input instanceof HTMLInputElement && input.value === key;
  }, {}, testApiKey);
  await wait(500);

  const stored = await popupPage.evaluate(async () => ({
    sync: await chrome.storage.sync.get("llm"),
    local: await chrome.storage.local.get("llmApiKeys"),
  }));
  const syncedConfig = JSON.stringify(stored.sync);
  assert(!syncedConfig.includes(testApiKey), "API Key 不会写入 sync storage");
  assert(stored.local.llmApiKeys?.gemini === testApiKey, "API Key 写入 local storage");

  await popupPage.evaluate(async () => {
    await chrome.storage.local.remove("llmApiKeys");
    const data = await chrome.storage.sync.get("llm");
    if (data.llm?.providers) {
      for (const provider of Object.values(data.llm.providers)) provider.apiKey = "";
      await chrome.storage.sync.set({ llm: data.llm });
    }
  });

  console.log("\n浏览器验收通过。\n");
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
