import { createServer } from "node:http";
import { existsSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";

const extensionPath = path.resolve("dist");
const testApiKey = "acceptance-test-key";
const macChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const executablePath = process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined);
const controlPath = path.join(extensionPath, "acceptance-control.html");
writeFileSync(controlPath, "<!doctype html><title>acceptance control</title>");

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
      <body><main id="content">
        <p>This initial paragraph contains enough English words to verify that the extension scans ordinary local web pages without depending on an external website.</p>
        <p id="vocab-regression">One Aqara Forum member created a World Cup automation that: Detects live matches via a custom API. Uses AI to generate team-inspired lighting. Adjusts brightness before kickoff. Announces the start of each match automatically. A great example of event-driven smart home automation.</p>
        <p id="tooltip-regression">Smart Lock U400: unique guest codes that expire at checkout, automatically.</p>
        <p id="sentence-selection-regression">A carefully selected English sentence proves that selection takes priority over nearby context.</p>
        <p id="social-selection-regression">Eren Chen @ErenChenAI · 17h My favorite moment from the entire URKL Robot Fight! One brutal kick sent the robot's head hanging loose. and it somehow kept fighting like nothing happened</p>
        <p id="assist-regression">Now that we merged ChatGPT and Codex, what should we merge next? What's the double or nothing move.</p>
      </main></body>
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
  const controlPage = await browser.newPage();
  await controlPage.goto(`chrome-extension://${extensionId}/acceptance-control.html`, { waitUntil: "domcontentloaded" });
  const runtimeMessage = message => controlPage.evaluate(
    value => chrome.runtime.sendMessage(value),
    message,
  );

  console.log("\n[Content Script]");
  const contentPage = await browser.newPage();
  const contentErrors = [];
  contentPage.on("console", message => {
    if (message.type() === "error") contentErrors.push(message.text());
  });
  contentPage.on("pageerror", error => contentErrors.push(error.message));
  await contentPage.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: "domcontentloaded" });
  await contentPage.waitForSelector("#enlearn-styles", { timeout: 5_000 });
  assert(await contentPage.$(".enlearn-tooltip") !== null, "样式与 Tooltip 正常注入");

  await contentPage.waitForFunction(() => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original")?.startsWith("One Aqara"));
    return chunk?.querySelectorAll(".enlearn-word").length === 43;
  }, { timeout: 10_000 });
  const vocabRegression = await contentPage.evaluate(() => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original")?.startsWith("One Aqara"));
    const marked = Array.from(chunk?.querySelectorAll(".enlearn-word") || []);
    const uniqueWords = new Set(marked.map(element => element.getAttribute("data-word")));
    const uses = marked.find(element => element.getAttribute("data-word") === "uses");
    const ai = marked.find(element => element.getAttribute("data-word") === "ai");
    const api = marked.find(element => element.getAttribute("data-word") === "api");
    return {
      count: marked.length,
      uniqueCount: uniqueWords.size,
      hasAqara: uniqueWords.has("aqara"),
      usesDefinition: uses?.getAttribute("data-def"),
      aiDefinition: ai?.getAttribute("data-def"),
      apiDefinition: api?.getAttribute("data-def"),
    };
  });
  assert(vocabRegression.count === 43 && vocabRegression.uniqueCount === 39, "尽量标注覆盖截图段落中全部可释义单词");
  assert(!vocabRegression.hasAqara, "无离线释义的品牌名不会生成空标注");
  assert(vocabRegression.usesDefinition?.includes("使用"), "词形变化 uses 使用原形释义");
  assert(vocabRegression.aiDefinition?.includes("人工智能") && vocabRegression.apiDefinition?.includes("应用程序接口"), "AI 与 API 缩写可正常标注");

  const aiWord = await contentPage.$('.enlearn-word[data-word="ai"]');
  await aiWord?.hover();
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip && getComputedStyle(tooltip).display !== "none" && tooltip.textContent?.includes("人工智能");
  });
  assert(true, "标注词悬浮后显示中文释义");

  const uniqueWord = await contentPage.$('.enlearn-word[data-word="unique"]');
  await uniqueWord?.hover();
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip && getComputedStyle(tooltip).display !== "none" &&
      tooltip.querySelector(".enlearn-tooltip-name")?.textContent === "unique";
  });
  const richTooltip = await contentPage.evaluate(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return {
      word: tooltip?.querySelector(".enlearn-tooltip-name")?.textContent,
      phonetic: tooltip?.querySelector(".enlearn-tooltip-phonetic")?.textContent,
      definition: tooltip?.querySelector(".enlearn-tooltip-def")?.textContent,
      audioLabel: tooltip?.querySelector(".enlearn-tooltip-audio")?.getAttribute("aria-label"),
      statusLabel: tooltip?.querySelector(".enlearn-tooltip-status")?.getAttribute("aria-label"),
      analyzeLabel: tooltip?.querySelector(".enlearn-tooltip-analyze")?.textContent,
      sentenceAnalyzeLabel: tooltip?.querySelector(".enlearn-tooltip-sentence-analyze")?.textContent,
      addLabel: tooltip?.querySelector(".enlearn-pill-add")?.textContent,
      knowLabel: tooltip?.querySelector(".enlearn-pill-know")?.textContent,
    };
  });
  assert(richTooltip.word === "unique", "Tooltip 显示当前英文单词");
  assert(Boolean(richTooltip.phonetic?.match(/^\/.+\/$/)), "Tooltip 显示离线音标");
  assert(richTooltip.definition === "a. 独一无二的, 独特的, 稀罕的", "Tooltip 显示完整中文释义");
  assert(richTooltip.audioLabel === "播放 unique 的发音", "Tooltip 提供发音按钮");
  assert(richTooltip.statusLabel === "未掌握", "Tooltip 显示掌握状态");
  assert(richTooltip.analyzeLabel?.includes("掰词"), "Tooltip 显示掰词按钮");
  assert(richTooltip.sentenceAnalyzeLabel?.includes("句型分析"), "Tooltip 在指定位置显示句型分析按钮");
  assert(richTooltip.addLabel === "+ 生词" && richTooltip.knowLabel === "掌握了", "Tooltip 显示收藏与掌握操作");

  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip?.dataset.state === "fallback" &&
      tooltip.classList.contains("enlearn-tooltip-expanded") &&
      tooltip.querySelector(".enlearn-sentence-original")?.textContent?.startsWith("Smart Lock U400") &&
      tooltip.querySelector(".enlearn-sentence-fallback")?.textContent?.includes("请先在设置中配置 AI");
  });
  assert(true, "无选区时句型分析回退当前单词所在整句并显示无 Key 提示");
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());

  const selectedSentence = "A carefully selected English sentence proves that selection takes priority over nearby context.";
  await contentPage.evaluate(expected => {
    const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    if (!rendered) throw new Error("Selected-sentence fixture was not rendered");
    const range = document.createRange();
    range.selectNodeContents(rendered);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  }, selectedSentence);
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());
  await contentPage.waitForFunction(expected =>
    document.querySelector(".enlearn-sentence-original")?.textContent === expected,
  {}, selectedSentence);
  assert(true, "存在英文选区时句型分析优先采用完整选区");

  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());
  const socialSelection = "Eren Chen @ErenChenAI · 17h My favorite moment from the entire URKL Robot Fight! One brutal kick sent the robot's head hanging loose. and it somehow kept fighting like nothing happened";
  const happenedWord = await contentPage.evaluateHandle(expected => {
    const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    if (!rendered) throw new Error("Social-selection fixture was not rendered");
    const range = document.createRange();
    range.selectNodeContents(rendered);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    return rendered.querySelector('.enlearn-word[data-word="happened"]');
  }, socialSelection);
  await happenedWord.asElement()?.hover();
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip-name")?.textContent === "happened");
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-sentence-original")?.textContent ===
      "and it somehow kept fighting like nothing happened");
  assert(true, "社交网站选区含元数据和多句时自动提取当前单词所在句");
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());
  await uniqueWord?.hover();
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip-name")?.textContent === "unique");

  await contentPage.$eval(".enlearn-tooltip-analyze", button => button.click());
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip?.dataset.state === "fallback" &&
      !tooltip.querySelector(".enlearn-sentence-structure-panel") &&
      tooltip.querySelector(".enlearn-tooltip-explanation");
  });
  assert(true, "掰词与句型分析可在同一浮层互斥切换");
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip?.dataset.state === "fallback" &&
      tooltip.querySelector(".enlearn-tooltip-explanation")?.textContent?.includes("当前未配置 AI");
  });
  assert(await contentPage.$eval(".enlearn-tooltip", tooltip =>
    Boolean(tooltip.querySelector(".enlearn-tooltip-name") &&
      tooltip.querySelector(".enlearn-tooltip-explanation") &&
      tooltip.querySelector(".enlearn-tooltip-actions .enlearn-pill-add") &&
      tooltip.querySelector(".enlearn-tooltip-actions .enlearn-pill-know"))),
  "掰词会在同一浮窗展开离线降级讲解并保留底部操作");

  await contentPage.$eval(".enlearn-tooltip-actions .enlearn-pill-add", button => button.click());
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip?.querySelector(".enlearn-tooltip-actions .enlearn-pill-active-add")?.textContent === "已加入" &&
      tooltip.querySelector(".enlearn-tooltip-explanation")?.textContent?.includes("当前未配置 AI");
  });
  await controlPage.waitForFunction(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("openen-data");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction("vocab", "readonly");
    const record = await new Promise((resolve, reject) => {
      const request = transaction.objectStore("vocab").index("by_word").get("unique");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record?.definition === "a. 独一无二的, 独特的, 稀罕的";
  }, { timeout: 5_000 });
  assert(true, "展开态 + 生词会保留讲解并保存词条与释义");
  await contentPage.screenshot({ path: "/tmp/bai-it-word-explanation.png" });

  const guestWord = await contentPage.$('.enlearn-word[data-word="guest"]');
  await guestWord?.hover();
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip?.dataset.state === "collapsed" &&
      tooltip.querySelector(".enlearn-tooltip-name")?.textContent === "guest" &&
      !tooltip.querySelector(".enlearn-tooltip-explanation");
  });
  assert(true, "切换单词会丢弃旧讲解并恢复收起态");

  await uniqueWord?.hover();
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "unique");
  await contentPage.click(".enlearn-tooltip-analyze");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback");
  await wait(500);
  assert(await contentPage.$eval(".enlearn-tooltip", tooltip =>
    tooltip.dataset.state === "fallback" && getComputedStyle(tooltip).display !== "none"),
  "掰词展开后即使浮层重新定位也保持稳定，不会闪烁消失");
  await contentPage.click(".enlearn-tooltip-analyze");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    !document.querySelector(".enlearn-tooltip-explanation"));
  assert(true, "再次点击掰词会收起讲解");

  await contentPage.click(".enlearn-tooltip-def");
  assert(await contentPage.$eval(".enlearn-tooltip", tooltip =>
    Boolean(tooltip.querySelector(".enlearn-tooltip-name") &&
      tooltip.querySelector(".enlearn-tooltip-phonetic") &&
      tooltip.querySelector(".enlearn-tooltip-audio") &&
      tooltip.querySelector(".enlearn-tooltip-status") &&
      tooltip.querySelector(".enlearn-pill-add, .enlearn-pill-active-add") &&
      tooltip.querySelector(".enlearn-pill-know"))),
  "点击中文释义不会清空 Tooltip 其他内容");

  await contentPage.click(".enlearn-tooltip-audio");
  assert(await contentPage.$eval(".enlearn-tooltip", tooltip =>
    getComputedStyle(tooltip).display !== "none" && tooltip.textContent?.includes("unique")),
  "点击发音按钮不会关闭 Tooltip");

  await contentPage.screenshot({ path: "/tmp/bai-it-tooltip-rich.png" });

  await contentPage.click(".enlearn-pill-know");
  await contentPage.waitForFunction(() =>
    !document.querySelector('.enlearn-word[data-word="unique"]'));
  const masteredUnique = await controlPage.evaluate(async () => {
    const stored = await chrome.storage.local.get({ knownWords: [] });
    return stored.knownWords.includes("unique");
  });
  assert(masteredUnique, "掌握了会持久化并移除当前页同词标注");
  assert(contentErrors.length === 0, "Tooltip 交互期间页面控制台无错误");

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

  const initialState = await runtimeMessage({
    type: "getTabState",
    tabId: contentTabId,
    hostname: "127.0.0.1",
  });
  assert(initialState.state === "active", "页面初始状态为 active");

  await runtimeMessage({ type: "pauseTab", tabId: contentTabId });
  await contentPage.waitForFunction(() => {
    const chunk = document.querySelector(".enlearn-chunked");
    const trigger = document.querySelector(".enlearn-trigger");
    return (chunk && getComputedStyle(chunk).display === "none") ||
      (trigger && getComputedStyle(trigger).display === "none");
  });
  assert(true, "暂停会隐藏拆分内容或手动触发器");

  await runtimeMessage({ type: "resumeTab", tabId: contentTabId });
  await wait(500);
  const resumedState = await runtimeMessage({
    type: "getTabState",
    tabId: contentTabId,
    hostname: "127.0.0.1",
  });
  assert(resumedState.state === "active", "恢复后页面状态回到 active");

  await runtimeMessage({ type: "toggleSite", hostname: "127.0.0.1" });
  await runtimeMessage({ type: "toggleSite", hostname: "127.0.0.1" });
  const reenabledState = await runtimeMessage({
    type: "getTabState",
    tabId: contentTabId,
    hostname: "127.0.0.1",
  });
  assert(reenabledState.state === "active", "站点禁用再启用不会遗留 paused 状态");

  console.log("\n[Popup]");
  const popupElements = await popupPage.evaluate(() => ({
    logo: document.querySelector(".logo")?.textContent,
    headerPower: Boolean(document.querySelector("#header-power")),
    action: Boolean(document.querySelector("#action-btn")),
    siteToggle: Boolean(document.querySelector("#site-toggle")),
    assistModes: document.querySelectorAll("#assist-control button").length,
    displayModes: document.querySelectorAll("#display-control button").length,
    vocabOptions: Array.from(document.querySelectorAll("#vocab-select option"), option => option.textContent),
  }));
  assert(popupElements.logo === "掰it" && popupElements.headerPower, "Popup Header 与电源按钮正常渲染");
  assert(popupElements.action && popupElements.siteToggle, "Popup 核心控件正常渲染");
  assert(popupElements.assistModes === 3, "Popup 掰多少包含 3 个选项");
  assert(popupElements.displayModes === 3, "Popup 显示方式包含 3 个选项");
  assert(popupElements.vocabOptions.join(",") === "尽量标注,初中以上,高中以上,高考以上,四级以上,六级以上,考研以上,只标进阶", "Popup 词汇档位完整且顺序正确");

  const selectAssistMode = async mode => {
    const clicked = await popupPage.evaluate(expectedMode => {
      const button = document.querySelector(`[data-assist="${expectedMode}"]`);
      if (!(button instanceof HTMLElement)) return false;
      button.click();
      return true;
    }, mode);
    if (!clicked) throw new Error(`Cannot click assist mode: ${mode}`);
    await popupPage.waitForFunction(expectedMode =>
      document.querySelector(`[data-assist="${expectedMode}"]`)?.classList.contains("active"),
    { timeout: 5_000 }, mode);
    await contentPage.waitForFunction(expectedMode => {
      const original = document.querySelector("#assist-regression");
      const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
        .find(element => element.getAttribute("data-original")?.startsWith("Now that we merged"));
      const marked = rendered?.querySelectorAll(".enlearn-word") ?? [];
      const selected = expectedMode === "high"
        ? rendered && !rendered.classList.contains("enlearn-vocab-only")
        : rendered?.classList.contains("enlearn-vocab-only");
      return original?.classList.contains("enlearn-original-hidden") && selected && marked.length > 0;
    }, { timeout: 10_000 }, mode);
    return contentPage.evaluate(() => {
      const renderings = Array.from(document.querySelectorAll(".enlearn-chunked"))
        .filter(element => element.getAttribute("data-original")?.startsWith("Now that we merged"));
      const rendered = renderings[0];
      return {
        vocabOnly: rendered?.classList.contains("enlearn-vocab-only"),
        renderingCount: renderings.length,
        lineCount: rendered?.querySelectorAll(".enlearn-line").length ?? 0,
        text: rendered?.textContent?.replace(/\s+/g, " ").trim(),
        words: Array.from(rendered?.querySelectorAll(".enlearn-word") ?? [], element => ({
          word: element.getAttribute("data-word"),
          definition: element.getAttribute("data-def"),
        })),
      };
    });
  };

  const screenshotAssistMode = async path => {
    await contentPage.mouse.move(790, 590);
    await wait(250);
    await contentPage.evaluate(() => {
      const tooltip = document.querySelector(".enlearn-tooltip");
      if (tooltip instanceof HTMLElement) tooltip.style.display = "none";
    });
    await contentPage.screenshot({ path });
  };

  const highAssist = await selectAssistMode("high");
  assert(!highAssist.vocabOnly && highAssist.lineCount > 1 && highAssist.words.length > 0, "多掰模式拆句后保留词汇翻译");
  await screenshotAssistMode("/tmp/bai-it-assist-high.png");
  const lowAssist = await selectAssistMode("low");
  assert(lowAssist.vocabOnly && lowAssist.words.length > 0, "少掰模式不拆句时仍保留词汇翻译");
  assert(lowAssist.renderingCount === 1 && lowAssist.lineCount === 0, "少掰模式不重复文本且不改变原排版");
  await screenshotAssistMode("/tmp/bai-it-assist-low.png");
  const clickedManualTrigger = await contentPage.evaluate(() => {
    const trigger = document.querySelector('.enlearn-vocab-only[data-original^="Now that we merged"] .enlearn-trigger');
    if (!(trigger instanceof HTMLElement)) return false;
    trigger.click();
    return true;
  });
  assert(clickedManualTrigger, "少掰模式保留手动掰句按钮");
  await contentPage.waitForFunction(() => {
    const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original")?.startsWith("Now that we merged"));
    return rendered &&
      !rendered.classList.contains("enlearn-vocab-only") &&
      rendered.querySelectorAll(".enlearn-word").length > 0;
  }, { timeout: 10_000 });
  assert(true, "少掰模式保留手动掰句能力且手动拆分后翻译仍存在");
  const mediumAssist = await selectAssistMode("medium");
  assert(mediumAssist.vocabOnly && mediumAssist.words.length > 0, "适中模式不拆句时仍保留词汇翻译");
  assert(mediumAssist.renderingCount === 1 && mediumAssist.lineCount === 0, "适中模式不重复文本且不改变原排版");
  assert(
    lowAssist.text === mediumAssist.text &&
      lowAssist.text === "Now that we merged ChatGPT and Codex, what should we merge next? What's the double or nothing move.",
    "少掰与适中模式完整保留原文",
  );
  await screenshotAssistMode("/tmp/bai-it-assist-medium.png");
  assert(
    lowAssist.words.some(item => item.word === "merged" && item.definition) &&
      mediumAssist.words.some(item => item.word === "merged" && item.definition),
    "少掰与适中模式的标注包含有效释义",
  );

  await popupPage.screenshot({ path: "/tmp/bai-it-popup-enabled.png" });
  await runtimeMessage({ type: "setGlobalEnabled", enabled: false });
  await wait(300);
  const disabledState = await runtimeMessage({
    type: "getTabState",
    tabId: contentTabId,
    hostname: "127.0.0.1",
  });
  assert(disabledState.state === "disabled", "全局关闭优先于站点和页面状态");

  const disabledPopup = await browser.newPage();
  await disabledPopup.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: "domcontentloaded" });
  await disabledPopup.waitForSelector("body.is-disabled #disabled-power");
  const disabledElements = await disabledPopup.evaluate(() => ({
    logo: document.querySelector(".logo")?.textContent,
    headerPower: Boolean(document.querySelector("#header-power")),
    message: document.querySelector(".disabled-view h1")?.textContent,
  }));
  assert(disabledElements.logo === "掰it" && disabledElements.headerPower, "关闭态保留 Header 与电源按钮");
  assert(disabledElements.message === "掰it 已关闭", "关闭态提示文案正确");
  await disabledPopup.screenshot({ path: "/tmp/bai-it-popup-disabled.png" });
  await disabledPopup.click("#disabled-power");
  await wait(300);
  const restartedState = await runtimeMessage({
    type: "getTabState",
    tabId: contentTabId,
    hostname: "127.0.0.1",
  });
  assert(restartedState.state === "active", "关闭态电源按钮可重新启动全部功能");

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

  const stored = await controlPage.evaluate(async () => ({
    sync: await chrome.storage.sync.get("llm"),
    local: await chrome.storage.local.get("llmApiKeys"),
  }));
  const syncedConfig = JSON.stringify(stored.sync);
  assert(!syncedConfig.includes(testApiKey), "API Key 不会写入 sync storage");
  assert(stored.local.llmApiKeys?.gemini === testApiKey, "API Key 写入 local storage");

  const modelPage = await browser.newPage();
  await modelPage.setViewport({ width: 1328, height: 708, deviceScaleFactor: 1 });
  await modelPage.setRequestInterception(true);
  modelPage.on("request", request => {
    if (request.url() === "https://api.deepseek.com/models") {
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          object: "list",
          data: [
            { id: "deepseek-v4-flash", object: "model", owned_by: "deepseek" },
            { id: "deepseek-v4-pro", object: "model", owned_by: "deepseek" },
          ],
        }),
      });
      return;
    }
    if (request.url() === "https://api.deepseek.com/v1/chat/completions") {
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          choices: [{
            message: {
              content: JSON.stringify([{
                index: 0,
                original: "Although the project had been delayed by several unexpected issues, the team managed to deliver a working prototype on time.",
                chunked: "Although the project had been delayed by several unexpected issues,\n  the team managed to deliver a working prototype on time.",
                is_simple: false,
                new_words: [],
              }]),
            },
          }],
        }),
      });
      return;
    }
    request.continue();
  });
  await modelPage.goto(`chrome-extension://${extensionId}/options.html#settings`, { waitUntil: "domcontentloaded" });
  await modelPage.waitForSelector(".settings-provider-btn");
  await modelPage.$$eval(".settings-provider-btn", buttons => {
    const deepseek = buttons.find(button => button.textContent?.trim() === "DeepSeek");
    if (!(deepseek instanceof HTMLButtonElement)) throw new Error("DeepSeek provider missing");
    deepseek.click();
  });
  await modelPage.waitForFunction(() => document.querySelector(".settings-provider-btn.active")?.textContent?.trim() === "DeepSeek");
  await modelPage.type(".settings-input", "deepseek-test-key");
  await modelPage.click(".settings-verify-btn");
  await modelPage.waitForFunction(() => document.querySelector(".settings-verify-result.ok")?.textContent?.includes("连接成功"));
  const deepseekModels = await modelPage.$$eval(".settings-select option", options => options.map(option => option.value));
  assert(
    deepseekModels.join(",") === "deepseek-v4-flash,deepseek-v4-pro",
    "连接成功后动态展示 Provider 返回的最新文本模型",
  );
  assert(
    await modelPage.$eval(".settings-select", select => select.value) === "deepseek-v4-flash",
    "旧模型不可用时自动切换到最新可用模型",
  );
  await modelPage.screenshot({ path: "/tmp/bai-it-dynamic-models.png", fullPage: true });

  await controlPage.evaluate(async () => {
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
  if (existsSync(controlPath)) unlinkSync(controlPath);
}
