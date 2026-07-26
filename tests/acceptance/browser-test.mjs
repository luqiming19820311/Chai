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
      <head>
        <title>拆 acceptance fixture</title>
        <style>.reddit-card * { border-style: none !important; }</style>
      </head>
      <body><main id="content">
        <p>This initial paragraph contains enough English words to verify that the extension scans ordinary local web pages without depending on an external website.</p>
        <p id="vocab-regression">One Aqara Forum member created a World Cup automation that: Detects live matches via a custom API. Uses AI to generate team-inspired lighting. Adjusts brightness before kickoff. Announces the start of each match automatically. A great example of event-driven smart home automation.</p>
        <p id="tooltip-regression">Smart Lock U400: unique guest codes that expire at checkout, automatically.</p>
        <div id="mixed-block-regression">
          This page allows you to request an IP change for a specific service.<br><br>
          The cost of IP change submitted via this form is $7.39. After payment is received we will perform the following:<br><br>
          <ul><li>We will verify that it is accessible from all continents.</li></ul>
          <br>All data will be preserved, however we do recommend that you have a backup, just in case.<br><br>
          Once you click the button below, a new support ticket will be created, and an automated response will be sent to you. Please review the automatic response as it contains important information about how this request is handled.<br><br>
          Please select a service below to initiate IP change:
          <table id="mixed-block-table"><tbody><tr><td>approved-bird-1.localdomain</td><td><button>Request IP Change</button></td></tr></tbody></table>
        </div>
        <shreddit-post class="reddit-card" style="display: block; position: relative">
          <a id="reddit-card-overlay" slot="full-post-link" href="#reddit-card-overlay-navigated" style="position: absolute; inset: 0"></a>
          <a id="reddit-title-regression-link" slot="title" href="https://www.reddit.com/r/bangalorejob/comments/1v4foni/indian_fresher_job_market_is_brutal_even_with/">Indian fresher job market is brutal even with strong coding profiles</a>
          <a id="reddit-pointer-regression-link" class="pointer-events-none" href="#reddit-pointer-regression-navigated" style="pointer-events: none">
            <p id="reddit-pointer-regression">This Reddit post contains a unique manufacturer discussion with enough English words for reliable annotation testing.</p>
          </a>
        </shreddit-post>
        <p id="sentence-selection-regression">A carefully selected English sentence proves that selection takes priority over nearby context.</p>
        <p id="social-selection-regression">Eren Chen @ErenChenAI · 17h My favorite moment from the entire URKL Robot Fight! One brutal kick sent the robot's head hanging loose. and it somehow kept fighting like nothing happened</p>
        <p id="assist-regression">Now that we merged ChatGPT and Codex, what should we merge next? What's the double or nothing move.</p>
        <input id="shortcut-input" aria-label="Shortcut guard input">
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

  const mixedBlockTexts = [
    "This page allows you to request an IP change for a specific service.",
    "The cost of IP change submitted via this form is $7.39. After payment is received we will perform the following:",
    "All data will be preserved, however we do recommend that you have a backup, just in case.",
    "Once you click the button below, a new support ticket will be created, and an automated response will be sent to you. Please review the automatic response as it contains important information about how this request is handled.",
    "Please select a service below to initiate IP change:",
  ];
  await contentPage.waitForFunction(expectedTexts => expectedTexts.every(expected => {
    const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    return Boolean(rendered?.querySelector('.enlearn-word[data-def]:not([data-def=""])'));
  }), { timeout: 2_000 }, mixedBlockTexts);
  const mixedBlockState = await contentPage.evaluate(expectedTexts => ({
    renderedCount: expectedTexts.filter(expected => Array.from(document.querySelectorAll(".enlearn-chunked"))
      .some(element => element.getAttribute("data-original") === expected)).length,
    paymentDefinition: Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expectedTexts[1])
      ?.querySelector('.enlearn-word[data-word="payment"]')?.getAttribute("data-def"),
    automatedDefinition: Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expectedTexts[3])
      ?.querySelector('.enlearn-word[data-word="automated"]')?.getAttribute("data-def"),
    directTextDisplay: getComputedStyle(Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expectedTexts[0])).display,
    tableCount: document.querySelectorAll("#mixed-block-table").length,
    buttonText: document.querySelector("#mixed-block-table button")?.textContent,
  }), mixedBlockTexts);
  assert(mixedBlockState.renderedCount === mixedBlockTexts.length, "混合块容器的直属说明文字全部生成标注节点");
  assert(mixedBlockState.paymentDefinition?.includes("付款") && mixedBlockState.automatedDefinition?.includes("自动化"), "混合块直属文字使用离线中文词典释义");
  assert(mixedBlockState.directTextDisplay === "inline", "混合块直属文字保持原有行内排版");
  assert(mixedBlockState.tableCount === 1 && mixedBlockState.buttonText === "Request IP Change", "处理直属文字不改动同容器的表格与按钮");
  const mixedPaymentWord = await contentPage.evaluateHandle(expected => Array.from(document.querySelectorAll(".enlearn-chunked"))
    .find(element => element.getAttribute("data-original") === expected)
    ?.querySelector('.enlearn-word[data-word="payment"]'), mixedBlockTexts[1]);
  await mixedPaymentWord.asElement()?.hover();
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return getComputedStyle(tooltip).display !== "none" &&
      tooltip.querySelector(".enlearn-tooltip-name")?.textContent === "payment" &&
      tooltip.querySelector(".enlearn-tooltip-def")?.textContent?.includes("付款");
  }, { timeout: 2_000 });
  assert(true, "混合块直属文字可真实悬停显示中文释义");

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

  const redditTitleOriginal = "Indian fresher job market is brutal even with strong coding profiles";
  await contentPage.waitForFunction(expected => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    return Boolean(chunk?.querySelector('.enlearn-word[data-word="market"]')?.getAttribute("data-def"));
  }, { timeout: 2_000 }, redditTitleOriginal);
  const redditTitleWord = await contentPage.evaluateHandle(expected => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    return chunk?.querySelector('.enlearn-word[data-word="market"]');
  }, redditTitleOriginal);
  await redditTitleWord.asElement()?.hover();
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return getComputedStyle(tooltip).display !== "none" &&
      tooltip.querySelector(".enlearn-tooltip-name")?.textContent === "market" &&
      Boolean(tooltip.querySelector(".enlearn-tooltip-def")?.textContent?.trim());
  }, { timeout: 2_000 });
  const redditTitleHoverState = await redditTitleWord.asElement()?.evaluate(word => {
    const rect = word.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      hitWord: hit?.getAttribute("data-word"),
      borderBottomStyle: getComputedStyle(word).borderBottomStyle,
    };
  });
  assert(redditTitleHoverState?.hitWord === "market", "Reddit 标题透明覆盖层不会挡住单词悬浮");
  assert(redditTitleHoverState?.borderBottomStyle === "dotted", "Reddit 全局样式不会隐藏标题单词标记");
  assert(true, "Reddit 标题单词悬浮后显示中文释义");

  const redditOriginal = "This Reddit post contains a unique manufacturer discussion with enough English words for reliable annotation testing.";
  await contentPage.waitForFunction(expected => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    return Boolean(chunk?.querySelector('.enlearn-word[data-word="unique"]')?.getAttribute("data-def"));
  }, {}, redditOriginal);
  const redditPointerState = await contentPage.evaluate(expected => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    const word = chunk?.querySelector('.enlearn-word[data-word="unique"]');
    const link = word?.closest("a");
    return {
      definition: word?.getAttribute("data-def"),
      linkPointerEvents: link ? getComputedStyle(link).pointerEvents : "",
    };
  }, redditOriginal);
  assert(redditPointerState.definition === "a. 独一无二的, 独特的, 稀罕的", "Reddit 正文单词仍使用离线中文词典");
  assert(redditPointerState.linkPointerEvents === "none", "Reddit 回归容器复现 pointer-events 禁用状态");
  await contentPage.mouse.move(0, 0);
  await wait(250);
  const redditWord = await contentPage.evaluateHandle(expected => {
    const chunk = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    return chunk?.querySelector('.enlearn-word[data-word="unique"]');
  }, redditOriginal);
  await redditWord.asElement()?.hover();
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return getComputedStyle(tooltip).display !== "none" &&
      tooltip.querySelector(".enlearn-tooltip-name")?.textContent === "unique" &&
      tooltip.querySelector(".enlearn-tooltip-def")?.textContent === "a. 独一无二的, 独特的, 稀罕的";
  }, { timeout: 2_000 });
  assert(true, "Reddit 禁用指针的正文中悬浮单词仍显示中文释义");
  const redditHoverState = await redditWord.asElement()?.evaluate(word => {
    const rect = word.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      hitWord: hit?.getAttribute("data-word"),
      borderBottomStyle: getComputedStyle(word).borderBottomStyle,
    };
  });
  assert(redditHoverState?.hitWord === "unique", "Reddit 帖子透明覆盖层不会挡住单词悬浮");
  assert(redditHoverState?.borderBottomStyle === "dotted", "Reddit 全局样式不会隐藏单词标记");
  await contentPage.evaluate(() => { location.hash = ""; });
  await redditWord.asElement()?.click();
  await wait(100);
  assert(await contentPage.evaluate(() => location.hash === ""), "点击 Reddit 正文单词不会触发外层链接跳转");

  await contentPage.mouse.move(0, 0);
  await contentPage.$eval('.enlearn-word[data-word="unique"]', word => {
    word.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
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
      hasStatusIcon: Boolean(tooltip?.querySelector(".enlearn-tooltip-status")),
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
  assert(!richTooltip.hasStatusIcon, "Tooltip 不再显示独立勾选状态图标");
  assert(richTooltip.analyzeLabel?.includes("拆词"), "Tooltip 显示拆词按钮");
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
  await contentPage.mouse.move(0, 0);
  await contentPage.$eval('.enlearn-word[data-word="unique"]', word => {
    word.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip-name")?.textContent === "unique");

  await contentPage.$eval(".enlearn-tooltip-analyze", button => button.click());
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip?.dataset.state === "fallback" &&
      !tooltip.querySelector(".enlearn-sentence-structure-panel") &&
      tooltip.querySelector(".enlearn-tooltip-explanation");
  });
  assert(true, "拆词与句型分析可在同一浮层互斥切换");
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
  "拆词会在同一浮窗展开离线降级讲解并保留底部操作");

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

  await contentPage.mouse.move(0, 0);
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => {
    button.dispatchEvent(new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      pointerId: 77,
      pointerType: "mouse",
    }));
    document.querySelector('.enlearn-word[data-word="uses"]')?.dispatchEvent(
      new MouseEvent("mouseover", { bubbles: true }),
    );
    button.dispatchEvent(new PointerEvent("pointerup", {
      bubbles: true,
      button: 0,
      pointerId: 77,
      pointerType: "mouse",
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "guest" &&
    Boolean(document.querySelector(".enlearn-sentence-structure-panel")));
  assert(true, "按钮覆盖其他标注词时，完整指针序列不会把句型分析切到下层单词");
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => button.click());

  await contentPage.$eval(".enlearn-tooltip-analyze", button => {
    button.dispatchEvent(new PointerEvent("pointerdown", {
      bubbles: true,
      button: 0,
      pointerId: 78,
      pointerType: "mouse",
    }));
    document.querySelector('.enlearn-word[data-word="uses"]')?.dispatchEvent(
      new MouseEvent("mouseover", { bubbles: true }),
    );
    button.dispatchEvent(new PointerEvent("pointerup", {
      bubbles: true,
      button: 0,
      pointerId: 78,
      pointerType: "mouse",
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "guest" &&
    Boolean(document.querySelector(".enlearn-tooltip-explanation")));
  assert(true, "按钮覆盖其他标注词时，完整指针序列不会把拆词切到下层单词");
  await contentPage.$eval(".enlearn-tooltip-analyze", button => button.click());

  await contentPage.click(".enlearn-tooltip-sentence-analyze");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "guest" &&
    Boolean(document.querySelector(".enlearn-sentence-structure-panel")));
  assert(true, "真实鼠标的 pointerdown、pointerup、click 全序列只触发一次句型分析");
  await contentPage.click(".enlearn-tooltip-sentence-analyze");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed");

  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => {
    for (const type of ["pointerdown", "pointerup"]) button.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      button: 0,
      pointerType: "mouse",
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback" &&
    Boolean(document.querySelector(".enlearn-sentence-structure-panel")));
  assert(true, "动态页面即使 click 丢失，完整指针序列也会启动句型分析");
  await contentPage.$eval(".enlearn-tooltip-sentence-analyze", button => {
    for (const type of ["pointerdown", "pointerup"]) button.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      button: 0,
      pointerType: "mouse",
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed");

  await contentPage.$eval('.enlearn-word[data-word="unique"]', word => {
    word.dispatchEvent(new PointerEvent("pointermove", {
      bubbles: true,
      clientX: 100,
      clientY: 100,
      pointerType: "mouse",
    }));
    word.dispatchEvent(new MouseEvent("mouseover", {
      bubbles: true,
      clientX: 100,
      clientY: 100,
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "unique");
  await contentPage.$eval(".enlearn-tooltip-analyze", button => {
    for (const type of ["pointerdown", "pointerup"]) button.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      button: 0,
      pointerType: "mouse",
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback");
  assert(true, "动态页面即使 click 丢失，完整指针序列也会启动拆词");
  await contentPage.$eval(".enlearn-tooltip-analyze", button => {
    for (const type of ["pointerdown", "pointerup"]) button.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      button: 0,
      pointerType: "mouse",
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed");
  await contentPage.click(".enlearn-tooltip-analyze");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback");
  await wait(500);
  assert(await contentPage.$eval(".enlearn-tooltip", tooltip =>
    tooltip.dataset.state === "fallback" && getComputedStyle(tooltip).display !== "none"),
  "拆词展开后即使浮层重新定位也保持稳定，不会闪烁消失");
  await contentPage.click(".enlearn-tooltip-analyze");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    !document.querySelector(".enlearn-tooltip-explanation"));
  assert(true, "再次点击拆词会收起讲解");

  await contentPage.click(".enlearn-tooltip-def");
  assert(await contentPage.$eval(".enlearn-tooltip", tooltip =>
    Boolean(tooltip.querySelector(".enlearn-tooltip-name") &&
      tooltip.querySelector(".enlearn-tooltip-phonetic") &&
      tooltip.querySelector(".enlearn-tooltip-audio") &&
      tooltip.querySelector(".enlearn-pill-add, .enlearn-pill-active-add") &&
      tooltip.querySelector(".enlearn-pill-know"))),
  "点击中文释义不会清空 Tooltip 其他内容");

  await contentPage.click(".enlearn-tooltip-audio");
  await contentPage.waitForFunction(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    return tooltip && getComputedStyle(tooltip).display !== "none" && tooltip.textContent?.includes("unique");
  });
  assert(true, "点击发音按钮不会关闭 Tooltip");

  await contentPage.screenshot({ path: "/tmp/bai-it-tooltip-rich.png" });

  await contentPage.click(".enlearn-pill-know");
  await contentPage.waitForFunction(() =>
    !document.querySelector('.enlearn-word[data-word="unique"]'));
  await controlPage.waitForFunction(async () => {
    const stored = await chrome.storage.local.get({ knownWords: [] });
    return stored.knownWords.includes("unique");
  });
  assert(true, "掌握了会持久化并移除当前页同词标注");
  assert(contentErrors.length === 0, "Tooltip 交互期间页面控制台无错误");

  console.log("\n[Word explanation vocabulary capture]");
  const originalWordCaptureConfig = await runtimeMessage({ type: "getConfig" });
  const wordCaptureConfig = structuredClone(originalWordCaptureConfig);
  wordCaptureConfig.llm.activeProvider = "kimi_coding";
  wordCaptureConfig.llm.providers.kimi_coding.apiKey = "local-mock-key";
  await worker.evaluate(() => {
    globalThis.__acceptanceWordAnalysisRequests = 0;
    globalThis.__acceptanceOriginalFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      globalThis.__acceptanceWordAnalysisRequests += 1;
      const body = JSON.parse(String(init?.body));
      const isKimiCodingRequest = String(input) === "https://api.kimi.com/coding/v1/chat/completions";
      if (!isKimiCodingRequest || body.temperature !== undefined || body.max_tokens < 16_000) {
        return new Response("invalid Kimi Coding request", { status: 400 });
      }
      const prompt = String(body.messages?.at(-1)?.content ?? "");
      const content = prompt.includes("Analyze the sentence below")
        ? JSON.stringify({
            structure: "主语 + 谓语 + 宾语 + 定语从句 + 状语",
            components: [
              { role: "subject", label: "主语", text: "Smart Lock U400", meaning: "U400 智能门锁" },
              { role: "object", label: "宾语", text: "unique guest codes", meaning: "独立的访客密码" },
            ],
            translation: "U400 智能门锁提供独立的访客密码，这些密码会在退房时自动失效。",
          })
        : JSON.stringify({
            explanation: "这里的 guest 指临时访客，强调门锁可为访客设置独立密码。",
          });
      return new Response(JSON.stringify({
        choices: [{ message: { content } }],
      }), { headers: { "content-type": "application/json" } });
    };
  });
  await runtimeMessage({ type: "updateConfig", config: wordCaptureConfig });

  const wordCapturePage = await browser.newPage();
  await wordCapturePage.goto(contentPage.url(), { waitUntil: "domcontentloaded" });
  await wordCapturePage.waitForSelector('.enlearn-word[data-word="guest"]', { timeout: 10_000 });
  await wordCapturePage.$eval('.enlearn-word[data-word="guest"]', word => {
    word.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  await wordCapturePage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip-name")?.textContent === "guest");
  await wordCapturePage.click(".enlearn-tooltip-analyze");
  await wordCapturePage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "expanded" &&
    document.querySelector(".enlearn-tooltip-explanation")?.textContent?.includes("临时访客"));
  assert(true, "Kimi for Coding 拆词请求可返回并显示 AI 讲解");
  const analysisRequestCount = await worker.evaluate(() => globalThis.__acceptanceWordAnalysisRequests);
  await wordCapturePage.mouse.move(0, 0);
  await wordCapturePage.$eval('.enlearn-word[data-word="codes"]', word => {
    word.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  await wordCapturePage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "codes");
  await wordCapturePage.$eval('.enlearn-word[data-word="guest"]', word => {
    word.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  await wordCapturePage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "guest");
  await wordCapturePage.click(".enlearn-tooltip-analyze");
  await wordCapturePage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "expanded" &&
    document.querySelector(".enlearn-tooltip-explanation")?.textContent?.includes("临时访客"));
  assert(
    await worker.evaluate(() => globalThis.__acceptanceWordAnalysisRequests) === analysisRequestCount,
    "再次拆词命中缓存，不会重复请求 AI",
  );
  await wordCapturePage.click(".enlearn-tooltip-actions .enlearn-pill-add");
  await controlPage.waitForFunction(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("openen-data");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction(["vocab", "vocab_contexts"], "readonly");
    const vocab = await new Promise((resolve, reject) => {
      const request = transaction.objectStore("vocab").index("by_word").get("guest");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const contexts = vocab ? await new Promise((resolve, reject) => {
      const request = transaction.objectStore("vocab_contexts").index("by_vocab_id").getAll(vocab.id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }) : [];
    db.close();
    return vocab?.definition === "n. 客人, 来宾, 旅客\\n[化] 客体" && contexts.some(item =>
      item.context_definition === "这里的 guest 指临时访客，强调门锁可为访客设置独立密码。");
  }, { timeout: 5_000 });
  assert(true, "本地 mock 拆词后 + 生词分别保存离线释义与 AI 语境讲解");
  await wait(100);
  assert(
    await worker.evaluate(() => globalThis.__acceptanceWordAnalysisRequests) === analysisRequestCount,
    "+ 生词复用当前讲解，不会额外请求或等待 AI",
  );
  const wordCaptureOptionsPage = await browser.newPage();
  await wordCaptureOptionsPage.goto(`chrome-extension://${extensionId}/options.html#dashboard`);
  await wordCaptureOptionsPage.waitForSelector('.stat-card-action[data-vocab-status="new"]');
  await wordCaptureOptionsPage.click('.stat-card-action[data-vocab-status="new"]');
  await wordCaptureOptionsPage.waitForFunction(() =>
    Array.from(document.querySelectorAll("#dashboard-vocab-list .sent-vocab-word"))
      .some(item => item.textContent?.trim() === "guest"));
  const capturedWordDetails = await wordCaptureOptionsPage.evaluate(() => {
    const pills = Array.from(document.querySelectorAll("#dashboard-vocab-list .sent-vocab-pill"));
    const pill = pills.find(item => item.querySelector(".sent-vocab-word")?.textContent?.trim() === "guest");
    return {
      definition: pill?.querySelector(".sent-vocab-def")?.textContent?.trim(),
      contextDefinition: pill?.querySelector(".sent-vocab-context-def")?.textContent?.trim(),
    };
  });
  assert(
    capturedWordDetails.definition === "n. 客人, 来宾, 旅客\\n[化] 客体",
    "总览生词表保留离线词典释义",
  );
  assert(
    capturedWordDetails.contextDefinition?.includes("临时访客"),
    "总览生词表显示已收藏的 AI 语境讲解",
  );
  await wordCaptureOptionsPage.screenshot({ path: "/tmp/chai-dashboard-ai-explanation.png", fullPage: true });
  await wordCaptureOptionsPage.close();
  await wordCapturePage.click(".enlearn-tooltip-sentence-analyze");
  await wordCapturePage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "expanded" &&
    document.querySelector(".enlearn-sentence-summary")?.textContent?.includes("主语") &&
    document.querySelector(".enlearn-sentence-translation")?.textContent?.includes("智能门锁"));
  assert(true, "Kimi for Coding 句型分析请求可返回并显示结构与整句翻译");
  await controlPage.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("openen-data");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const record = await new Promise((resolve, reject) => {
      const request = db.transaction("vocab", "readonly")
        .objectStore("vocab").index("by_word").get("guest");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (record) {
      const transaction = db.transaction(["vocab", "vocab_contexts"], "readwrite");
      const vocabStore = transaction.objectStore("vocab");
      const contextStore = transaction.objectStore("vocab_contexts");
      const contextKeys = contextStore.index("by_vocab_id").getAllKeys(record.id);
      contextKeys.onsuccess = () => {
        for (const key of contextKeys.result) contextStore.delete(key);
        vocabStore.delete(record.id);
      };
      await new Promise((resolve, reject) => {
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    }
    db.close();
  });
  await wordCapturePage.close();
  await runtimeMessage({ type: "updateConfig", config: originalWordCaptureConfig });
  await worker.evaluate(() => {
    globalThis.fetch = globalThis.__acceptanceOriginalFetch;
    delete globalThis.__acceptanceOriginalFetch;
  });

  await runtimeMessage({
    type: "saveSentence",
    text: "Because the method used big warehouses and forks, the result changed.",
    source_url: "https://example.com/automatic-discovery",
    source_hostname: "example.com",
    manual: false,
    new_words: ["because", "method", "big", "warehouses", "forks"],
  });
  await runtimeMessage({
    type: "addToVocab",
    word: "method",
    definition: "方法",
    explanation: "在这句话中，method 表示解决问题所采用的方法。",
    sentence: "Because the method worked, the result changed.",
    sourceUrl: "https://example.com/manual-save",
  });
  await runtimeMessage({
    type: "addToVocab",
    word: "whenever",
    definition: "每当；不论何时",
    sentence: "Whenever it happens, remember it.",
    sourceUrl: "https://example.com/daily-new",
  });
  await runtimeMessage({ type: "markMastered", word: "control" });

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
  assert(popupElements.logo === "拆" && popupElements.headerPower, "Popup Header 与电源按钮正常渲染");
  assert(popupElements.action && popupElements.siteToggle, "Popup 核心控件正常渲染");
  assert(popupElements.assistModes === 3, "Popup 拆多少包含 3 个选项");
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
  assert(!highAssist.vocabOnly && highAssist.lineCount > 1 && highAssist.words.length > 0, "多拆模式拆句后保留词汇翻译");
  await screenshotAssistMode("/tmp/bai-it-assist-high.png");
  const lowAssist = await selectAssistMode("low");
  assert(lowAssist.vocabOnly && lowAssist.words.length > 0, "少拆模式不拆句时仍保留词汇翻译");
  assert(lowAssist.renderingCount === 1 && lowAssist.lineCount === 0, "少拆模式不重复文本且不改变原排版");
  await screenshotAssistMode("/tmp/bai-it-assist-low.png");
  const clickedManualTrigger = await contentPage.evaluate(() => {
    const trigger = document.querySelector('.enlearn-vocab-only[data-original^="Now that we merged"] .enlearn-trigger');
    if (!(trigger instanceof HTMLElement)) return false;
    trigger.click();
    return true;
  });
  assert(clickedManualTrigger, "少拆模式保留手动拆句按钮");
  await contentPage.waitForFunction(() => {
    const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original")?.startsWith("Now that we merged"));
    return rendered &&
      !rendered.classList.contains("enlearn-vocab-only") &&
      rendered.querySelectorAll(".enlearn-word").length > 0;
  }, { timeout: 10_000 });
  assert(true, "少拆模式保留手动拆句能力且手动拆分后翻译仍存在");
  const mediumAssist = await selectAssistMode("medium");
  assert(mediumAssist.vocabOnly && mediumAssist.words.length > 0, "适中模式不拆句时仍保留词汇翻译");
  assert(mediumAssist.renderingCount === 1 && mediumAssist.lineCount === 0, "适中模式不重复文本且不改变原排版");
  assert(
    lowAssist.text === mediumAssist.text &&
      lowAssist.text === "Now that we merged ChatGPT and Codex, what should we merge next? What's the double or nothing move.",
    "少拆与适中模式完整保留原文",
  );
  await screenshotAssistMode("/tmp/bai-it-assist-medium.png");
  assert(
    lowAssist.words.some(item => item.word === "merged" && item.definition) &&
      mediumAssist.words.some(item => item.word === "merged" && item.definition),
    "少拆与适中模式的标注包含有效释义",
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
  await contentPage.waitForFunction(() =>
    document.querySelectorAll("[data-enlearn-direct-text-source]").length === 0 &&
    document.querySelectorAll(".enlearn-chunked").length === 0);
  assert(true, "关闭扩展会完整还原混合块直属文字结构");

  const disabledPopup = await browser.newPage();
  await disabledPopup.goto(`chrome-extension://${extensionId}/popup.html`, { waitUntil: "domcontentloaded" });
  await disabledPopup.waitForSelector("body.is-disabled #disabled-power");
  const disabledElements = await disabledPopup.evaluate(() => ({
    logo: document.querySelector(".logo")?.textContent,
    headerPower: Boolean(document.querySelector("#header-power")),
    message: document.querySelector(".disabled-view h1")?.textContent,
  }));
  assert(disabledElements.logo === "拆" && disabledElements.headerPower, "关闭态保留 Header 与电源按钮");
  assert(disabledElements.message === "拆 已关闭", "关闭态提示文案正确");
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
  const optionsErrors = [];
  optionsPage.on("console", message => {
    if (message.type() === "error") optionsErrors.push(message.text());
  });
  optionsPage.on("pageerror", error => optionsErrors.push(error.message));
  await optionsPage.setViewport({ width: 832, height: 736, deviceScaleFactor: 2 });
  await optionsPage.goto(`chrome-extension://${extensionId}/options.html#settings`, { waitUntil: "domcontentloaded" });
  await optionsPage.waitForSelector(".settings-input");
  const navLabels = await optionsPage.$$eval(".nav-item", items => items.map(item => item.textContent?.trim()));
  assert(navLabels.join(",") === "总览,每日回味,设置", "Options 仅保留总览、每日回味和设置导航");
  assert(await optionsPage.$$eval(".settings-provider-btn", buttons => buttons.length) === 12, "设置页显示 12 个 Provider");
  const providerGroups = await optionsPage.$$eval(".settings-provider-row", rows => rows.map(row =>
    Array.from(row.querySelectorAll(".settings-provider-btn"), button =>
      button.querySelector(":scope > span")?.textContent?.trim()).join(",")));
  assert(
    providerGroups.join("|") ===
      "Gemini,ChatGPT,DeepSeek,Qwen,Kimi,GLM,GLM for Coding|Kimi for Coding,MiniMax,MiniMax for Coding,MiMo,MiMo for Coding",
    "Provider 按现有服务和新增服务固定为两组",
  );
  assert(await optionsPage.$$eval(".settings-provider-badge", badges => badges.length) === 4, "四个 Coding Provider 显示订阅标识");
  assert(await optionsPage.$$eval(".appearance-option", buttons => buttons.length) === 3, "设置页显示 3 个外观选项");
  assert(await optionsPage.$eval('.appearance-option[data-appearance="system"]', button =>
    button.getAttribute("aria-checked") === "true"), "新安装默认跟随系统外观");

  const recordShortcut = async (action, init) => {
    const selector = `.shortcut-recorder[data-shortcut-action="${action}"]`;
    await optionsPage.click(selector);
    await optionsPage.$eval(selector, (button, keyboardInit) => {
      button.dispatchEvent(new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...keyboardInit,
      }));
    }, init);
  };

  assert(await optionsPage.$$eval(".shortcut-recorder", buttons => buttons.length) === 2, "设置页显示拆词和句型分析两个快捷键录制框");
  assert(await optionsPage.$$eval(".shortcut-recorder", buttons =>
    buttons.map(button => button.textContent?.trim()).join(",")) === "点击设置,点击设置", "快捷键默认不预设");

  await recordShortcut("analyzeWord", {
    key: "D",
    code: "KeyD",
    metaKey: true,
    shiftKey: true,
  });
  await optionsPage.waitForFunction(() =>
    document.querySelector('[data-shortcut-action="analyzeWord"]')?.textContent?.trim() === "⌘⇧D");
  const shortcutsBeforeBlur = await controlPage.evaluate(async () =>
    (await chrome.storage.sync.get("tooltipShortcuts")).tooltipShortcuts);
  assert(shortcutsBeforeBlur === undefined, "录制组合后、点击外部前不会提前保存");
  await optionsPage.click("#shortcut-settings-title");
  await controlPage.waitForFunction(async () => {
    const value = (await chrome.storage.sync.get("tooltipShortcuts")).tooltipShortcuts;
    return value?.analyzeWord?.code === "KeyD" && value.analyzeWord.meta && value.analyzeWord.shift;
  });
  assert(true, "点击录制框外部后保存拆词快捷键到 sync storage");

  await recordShortcut("analyzeSentence", {
    key: "D",
    code: "KeyD",
    metaKey: true,
    shiftKey: true,
  });
  await optionsPage.click("#shortcut-settings-title");
  await optionsPage.waitForFunction(() =>
    document.querySelector(".shortcut-feedback")?.textContent?.includes("快捷键冲突"));
  const shortcutsAfterConflict = await controlPage.evaluate(async () =>
    (await chrome.storage.sync.get("tooltipShortcuts")).tooltipShortcuts);
  assert(shortcutsAfterConflict.analyzeSentence === null, "重复组合被拒绝且不会覆盖另一快捷键");

  await recordShortcut("analyzeSentence", {
    key: "S",
    code: "KeyS",
    altKey: true,
    shiftKey: true,
  });
  await optionsPage.click("#shortcut-settings-title");
  await controlPage.waitForFunction(async () => {
    const value = (await chrome.storage.sync.get("tooltipShortcuts")).tooltipShortcuts;
    return value?.analyzeSentence?.code === "KeyS" && value.analyzeSentence.alt && value.analyzeSentence.shift;
  });
  assert(true, "句型分析快捷键可独立保存");

  const wideShortcutColumns = await optionsPage.$eval(".shortcut-options", element =>
    getComputedStyle(element).gridTemplateColumns.split(" ").length);
  assert(wideShortcutColumns === 2, "快捷键设置在宽屏横向排列");
  await optionsPage.setViewport({ width: 640, height: 736, deviceScaleFactor: 2 });
  const narrowShortcutColumns = await optionsPage.$eval(".shortcut-options", element =>
    getComputedStyle(element).gridTemplateColumns.split(" ").length);
  assert(narrowShortcutColumns === 1, "快捷键设置在窄屏纵向排列");
  await optionsPage.setViewport({ width: 832, height: 736, deviceScaleFactor: 2 });

  await optionsPage.reload({ waitUntil: "domcontentloaded" });
  await optionsPage.waitForFunction(() =>
    document.querySelector('[data-shortcut-action="analyzeWord"]')?.textContent?.trim() === "⌘⇧D" &&
    document.querySelector('[data-shortcut-action="analyzeSentence"]')?.textContent?.trim() === "⌥⇧S");
  assert(true, "刷新设置页后仍显示已保存的两组快捷键");

  await contentPage.bringToFront();
  const hiddenShortcutIgnored = await contentPage.evaluate(() => {
    const tooltip = document.querySelector(".enlearn-tooltip");
    if (tooltip instanceof HTMLElement) tooltip.style.display = "none";
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "D",
      code: "KeyD",
      metaKey: true,
      shiftKey: true,
    });
    return document.dispatchEvent(event);
  });
  assert(hiddenShortcutIgnored, "Tooltip 隐藏时不接管网页快捷键");

  await contentPage.$eval('.enlearn-word[data-word="guest"]', word => {
    word.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed" &&
    document.querySelector(".enlearn-tooltip-name")?.textContent === "guest");
  const wordShortcutConsumed = await contentPage.evaluate(() => !document.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "D",
      code: "KeyD",
      metaKey: true,
      shiftKey: true,
    }),
  ));
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "fallback" &&
    Boolean(document.querySelector(".enlearn-tooltip-explanation")));
  assert(wordShortcutConsumed, "拆词快捷键实时同步到已打开网页并直接触发现有动作");
  await contentPage.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "D",
      code: "KeyD",
      metaKey: true,
      shiftKey: true,
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed");
  assert(true, "再次按拆词快捷键按现有逻辑收起");

  const inputShortcutIgnored = await contentPage.$eval("#shortcut-input", input => {
    input.focus();
    return input.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "D",
      code: "KeyD",
      metaKey: true,
      shiftKey: true,
    }));
  });
  assert(inputShortcutIgnored && await contentPage.$eval(".enlearn-tooltip", tooltip =>
    tooltip.dataset.state === "collapsed"), "网页输入框聚焦时不接管快捷键");

  await contentPage.evaluate(expected => {
    const input = document.querySelector("#shortcut-input");
    if (input instanceof HTMLElement) input.blur();
    const rendered = Array.from(document.querySelectorAll(".enlearn-chunked"))
      .find(element => element.getAttribute("data-original") === expected);
    if (!rendered) throw new Error("Shortcut sentence fixture was not rendered");
    const range = document.createRange();
    range.selectNodeContents(rendered);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    document.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "S",
      code: "KeyS",
      altKey: true,
      shiftKey: true,
    }));
  }, "A carefully selected English sentence proves that selection takes priority over nearby context.");
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-sentence-original")?.textContent ===
      "A carefully selected English sentence proves that selection takes priority over nearby context.");
  assert(true, "句型分析快捷键复用选区优先逻辑");
  await contentPage.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "S",
      code: "KeyS",
      altKey: true,
      shiftKey: true,
    }));
  });
  await contentPage.waitForFunction(() =>
    document.querySelector(".enlearn-tooltip")?.dataset.state === "collapsed");

  await runtimeMessage({ type: "pauseTab", tabId: contentTabId });
  await wait(100);
  const pausedShortcutIgnored = await contentPage.evaluate(() => document.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "D",
      code: "KeyD",
      metaKey: true,
      shiftKey: true,
    }),
  ));
  assert(pausedShortcutIgnored, "标签页暂停时不接管快捷键");
  await runtimeMessage({ type: "resumeTab", tabId: contentTabId });
  await wait(100);
  await optionsPage.bringToFront();

  const verifyAppearance = async (preference, theme, colors) => {
    await optionsPage.bringToFront();
    await optionsPage.click(`.appearance-option[data-appearance="${preference}"]`);
    await optionsPage.waitForFunction(expected =>
      document.documentElement.dataset.baiTheme === expected,
    {}, theme);
    await popupPage.waitForFunction(expected =>
      document.documentElement.dataset.baiTheme === expected,
    {}, theme);
    await contentPage.waitForFunction(expected =>
      document.documentElement.dataset.baiTheme === expected,
    {}, theme);
    await wait(250);

    const storedAppearance = await controlPage.evaluate(async () =>
      (await chrome.storage.sync.get("appearance")).appearance);
    assert(storedAppearance === preference, `${preference} 外观写入 sync storage`);

    const optionsColor = await optionsPage.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--page-bg").trim());
    const popupColor = await popupPage.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
    assert(optionsColor === colors.options, `Options 切换为${theme === "light" ? "浅色" : "深色"}主题`);
    assert(popupColor === colors.popup, `Popup 切换为${theme === "light" ? "浅色" : "深色"}主题`);

    const tooltipColor = await contentPage.$eval(".enlearn-tooltip", tooltip => {
      tooltip.style.display = "block";
      tooltip.style.left = "24px";
      tooltip.style.top = "24px";
      return getComputedStyle(tooltip).backgroundColor;
    });
    assert(tooltipColor === colors.tooltip, `网页浮层切换为${theme === "light" ? "浅色" : "深色"}主题`);

    await optionsPage.bringToFront();
    await wait(250);
    await optionsPage.screenshot({ path: `/tmp/bai-it-settings-${theme}.png`, fullPage: true });
    await popupPage.bringToFront();
    await wait(250);
    await popupPage.screenshot({ path: `/tmp/bai-it-popup-${theme}.png` });
    await contentPage.bringToFront();
    await contentPage.screenshot({ path: `/tmp/bai-it-tooltip-${theme}.png` });
    await optionsPage.bringToFront();
  };

  await verifyAppearance("light", "light", {
    options: "#f7f4ef",
    popup: "#fbfaf7",
    tooltip: "rgb(255, 253, 250)",
  });
  await verifyAppearance("dark", "dark", {
    options: "#09090b",
    popup: "#101012",
    tooltip: "rgb(15, 15, 26)",
  });

  await optionsPage.evaluate(() => { window.location.hash = "review"; });
  await optionsPage.waitForSelector(".daily-review-columns");
  const reviewSummary = await optionsPage.evaluate(() => ({
    title: document.querySelector(".section-head")?.textContent?.trim(),
    columnTitles: Array.from(document.querySelectorAll(".daily-review-column-title"), item => item.textContent?.trim()),
    newWords: Array.from(document.querySelectorAll('[data-review-status="new"] .review-vocab-word'), item => item.textContent?.trim()),
    masteredWords: Array.from(document.querySelectorAll('[data-review-status="mastered"] .review-vocab-word'), item => item.textContent?.trim()),
    hasDetails: Array.from(document.querySelectorAll(".daily-review-word-card")).every(card =>
      Boolean(card.querySelector(".review-vocab-phonetic")?.textContent?.trim()) &&
      Boolean(card.querySelector(".review-vocab-def")?.textContent?.trim())),
    hasBanner: Boolean(document.querySelector(".onboarding-banner")),
    hasWeeklyStat: Boolean(document.querySelector(".weekly-stat")),
    hasBreakExercise: Boolean(document.querySelector(".learn-sentence, .break-point, .answer-section")),
  }));
  assert(reviewSummary.title === "每日回味", "每日回味标题正常显示");
  assert(reviewSummary.columnTitles.join(",") === "生词,已掌握", "每日回味按草图显示生词和已掌握双栏");
  assert(
    reviewSummary.newWords.sort().join(",") === "method,whenever",
    "生词栏只显示今天主动加入的生词",
  );
  assert(
    reviewSummary.masteredWords.sort().join(",") === "control,unique",
    "已掌握栏只显示今天标记掌握的词",
  );
  assert(reviewSummary.hasDetails, "每日回味词卡显示音标和释义");
  const methodReviewExplanation = await optionsPage.evaluate(() => {
    const card = Array.from(document.querySelectorAll(".daily-review-word-card"))
      .find(item => item.querySelector(".review-vocab-word")?.textContent?.trim() === "method");
    return card?.querySelector(".review-vocab-context-def")?.textContent?.trim();
  });
  assert(
    methodReviewExplanation?.includes("解决问题所采用的方法"),
    "每日回味词卡显示已保存的 AI 解释",
  );
  assert(!reviewSummary.hasBanner && !reviewSummary.hasWeeklyStat && !reviewSummary.hasBreakExercise, "每日回味移除示例提示、周统计和断句练习");

  const selectReviewWord = async word => {
    const selected = await optionsPage.evaluate(targetWord => {
      const cards = Array.from(document.querySelectorAll(".daily-review-word-card"));
      const card = cards.find(item => item.querySelector(".review-vocab-word")?.textContent?.trim() === targetWord);
      if (!(card instanceof HTMLElement)) return false;
      card.click();
      return true;
    }, word);
    assert(selected, `每日回味可选择 ${word}`);
  };
  await selectReviewWord("whenever");
  await selectReviewWord("control");
  await optionsPage.click(".daily-review-delete");
  await optionsPage.waitForFunction(() =>
    document.querySelectorAll('[data-review-status="new"] .daily-review-word-card').length === 1 &&
    document.querySelectorAll('[data-review-status="mastered"] .daily-review-word-card').length === 1);
  const deletedReviewWords = await controlPage.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("openen-data", 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction("vocab", "readonly");
    const index = transaction.objectStore("vocab").index("by_word");
    const find = word => new Promise((resolve, reject) => {
      const request = index.get(word);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return { whenever: await find("whenever"), control: await find("control") };
  });
  assert(!deletedReviewWords.whenever && !deletedReviewWords.control, "每日回味可跨栏永久删除选中的生词和已掌握词");
  await optionsPage.screenshot({ path: "/tmp/bai-it-daily-review-clean.png", fullPage: true });

  await optionsPage.evaluate(() => { window.location.hash = "settings"; });
  await optionsPage.waitForSelector(".settings-input");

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

  await optionsPage.evaluate(() => { window.location.hash = "dashboard"; });
  await optionsPage.waitForSelector('.stat-card-action[data-vocab-status="new"]');
  const dashboardSummary = await optionsPage.evaluate(() => ({
    labels: Array.from(document.querySelectorAll(".stat-card-action .stat-label"), item => item.textContent?.trim()),
    numbers: Array.from(document.querySelectorAll(".stat-card-action .stat-num"), item => item.textContent?.trim()),
    sentenceCards: document.querySelectorAll(".sentence-card").length,
    hasBanner: Boolean(document.querySelector(".onboarding-banner")),
    numberFont: getComputedStyle(document.querySelector(".stat-num")).fontFamily,
  }));
  assert(dashboardSummary.labels.join(",") === "生词,已掌握", "总览仅保留生词和已掌握统计卡");
  assert(dashboardSummary.numbers.join(",") === "1,1", "自动发现多个词后，手动加入一个词只增加一个生词");
  assert(dashboardSummary.sentenceCards === 0, "总览不再显示最近句子区域");
  assert(!dashboardSummary.hasBanner, "总览不再显示示例提示条");
  assert(dashboardSummary.numberFont.includes("Microsoft YaHei"), "总览统计数字使用微软雅黑字体栈");
  await optionsPage.screenshot({ path: "/tmp/bai-it-dashboard-clean.png", fullPage: true });

  const clickOptionsNav = async label => {
    const clicked = await optionsPage.evaluate(targetLabel => {
      const item = Array.from(document.querySelectorAll(".nav-item"))
        .find(candidate => candidate.textContent?.trim() === targetLabel);
      if (!(item instanceof HTMLElement)) return false;
      item.click();
      return true;
    }, label);
    assert(clicked, `可切换到${label}页面`);
  };

  await optionsPage.click('.stat-card-action[data-vocab-status="new"]');
  await optionsPage.waitForFunction(() =>
    document.querySelector("#dashboard-vocab-list .section-head")?.textContent === "生词");
  await clickOptionsNav("每日回味");
  await optionsPage.waitForFunction(() =>
    document.querySelector(".section-head")?.textContent === "每日回味");
  await clickOptionsNav("总览");
  await optionsPage.waitForFunction(() =>
    document.querySelector("#dashboard-vocab-list .section-head")?.textContent === "生词",
    { timeout: 3_000 });
  assert(true, "总览词表展开后切换页面仍保持展开状态");

  await optionsPage.click("#dashboard-vocab-list .dashboard-vocab-close");
  await optionsPage.waitForFunction(() => !document.querySelector("#dashboard-vocab-list"));
  await clickOptionsNav("每日回味");
  await optionsPage.waitForFunction(() =>
    document.querySelector(".section-head")?.textContent === "每日回味");
  await clickOptionsNav("总览");
  await optionsPage.waitForFunction(() => !document.querySelector("#dashboard-vocab-list"));
  assert(true, "手动收起总览词表后切换页面仍保持收起状态");

  const selectDashboardWord = async word => {
    const selected = await optionsPage.evaluate(targetWord => {
      const pills = Array.from(document.querySelectorAll("#dashboard-vocab-list .dashboard-vocab-selectable"));
      const pill = pills.find(item => item.querySelector(".sent-vocab-word")?.textContent?.trim() === targetWord);
      if (!(pill instanceof HTMLElement)) return false;
      pill.click();
      return true;
    }, word);
    assert(selected, `词表中可选择 ${word}`);
  };

  await optionsPage.click('.stat-card-action[data-vocab-status="mastered"]');
  await optionsPage.waitForFunction(() =>
    document.querySelector("#dashboard-vocab-list .section-head")?.textContent === "已掌握");
  const masteredDetails = await optionsPage.$eval("#dashboard-vocab-list .dashboard-vocab-selectable", pill => ({
    word: pill.querySelector(".sent-vocab-word")?.textContent?.trim(),
    phonetic: pill.querySelector(".sent-vocab-phonetic")?.textContent?.trim(),
    definition: pill.querySelector(".sent-vocab-def")?.textContent?.trim(),
  }));
  assert(masteredDetails.word === "unique", "点击已掌握统计卡可查看已掌握单词");
  assert(Boolean(masteredDetails.phonetic) && !masteredDetails.phonetic.includes("暂无"), "历史已掌握词补全音标");
  assert(Boolean(masteredDetails.definition) && !masteredDetails.definition.includes("暂无"), "历史已掌握词补全词性与中文释义");

  await optionsPage.click('.stat-card-action[data-vocab-status="new"]');
  await optionsPage.waitForFunction(() =>
    document.querySelector("#dashboard-vocab-list .section-head")?.textContent === "生词");
  const savedWords = await optionsPage.$$eval(
    "#dashboard-vocab-list .sent-vocab-word",
    words => words.map(word => word.textContent?.trim()),
  );
  assert(savedWords.join(",") === "method", "生词列表只显示用户明确加入的单词");
  await selectDashboardWord("method");
  await optionsPage.click("#dashboard-vocab-list .dashboard-vocab-move");
  await optionsPage.waitForFunction(() =>
    document.querySelector('.stat-card-action[data-vocab-status="new"] .stat-num')?.textContent === "0");
  await optionsPage.waitForFunction(() =>
    document.querySelector('.stat-card-action[data-vocab-status="mastered"] .stat-num')?.textContent === "2");
  const knownAfterMaster = await controlPage.evaluate(async () =>
    (await chrome.storage.local.get({ knownWords: [] })).knownWords);
  assert(knownAfterMaster.includes("method"), "总览移到已掌握后同步网页已掌握词集合");
  assert(true, "选中生词后可批量移到已掌握并刷新统计");

  await optionsPage.click('.stat-card-action[data-vocab-status="mastered"]');
  await optionsPage.waitForFunction(() =>
    document.querySelector("#dashboard-vocab-list .section-head")?.textContent === "已掌握");
  await selectDashboardWord("method");
  await optionsPage.click("#dashboard-vocab-list .dashboard-vocab-move");
  await optionsPage.waitForFunction(() =>
    document.querySelector('.stat-card-action[data-vocab-status="new"] .stat-num')?.textContent === "1");
  await optionsPage.waitForFunction(() =>
    document.querySelector('.stat-card-action[data-vocab-status="mastered"] .stat-num')?.textContent === "1");
  const knownAfterRestore = await controlPage.evaluate(async () =>
    (await chrome.storage.local.get({ knownWords: [] })).knownWords);
  assert(!knownAfterRestore.includes("method"), "总览移回生词后同步网页已掌握词集合");
  assert(true, "选中已掌握词后可批量移回生词并刷新统计");

  const unchangedCountBeforeRefresh = await optionsPage.$eval(
    '.stat-card-action[data-vocab-status="new"] .stat-num', item => item.textContent?.trim());
  await optionsPage.click(".dashboard-refresh");
  await optionsPage.waitForFunction(() =>
    document.querySelector(".dashboard-refresh")?.textContent?.trim() === "已刷新");
  const unchangedCountAfterRefresh = await optionsPage.$eval(
    '.stat-card-action[data-vocab-status="new"] .stat-num', item => item.textContent?.trim());
  assert(unchangedCountAfterRefresh === unchangedCountBeforeRefresh,
    "总览数据未变化时仍明确提示刷新完成");
  await optionsPage.waitForFunction(() =>
    document.querySelector(".dashboard-refresh")?.textContent?.trim() === "刷新");

  await runtimeMessage({
    type: "addToVocab",
    word: "whenever",
    definition: "每当；不论何时",
    sentence: "Whenever it happens, refresh the list.",
    sourceUrl: "https://example.com/refresh",
  });
  const countBeforeRefresh = await optionsPage.$eval(
    '.stat-card-action[data-vocab-status="new"] .stat-num', item => item.textContent?.trim());
  assert(countBeforeRefresh === "1", "外部新增单词后总览保持当前快照");
  await optionsPage.click(".dashboard-refresh");
  await optionsPage.waitForFunction(() =>
    document.querySelector('.stat-card-action[data-vocab-status="new"] .stat-num')?.textContent === "2");
  assert(true, "点击刷新后重新读取词表并更新单词数量");

  await optionsPage.click('.stat-card-action[data-vocab-status="new"]');
  await selectDashboardWord("whenever");
  await optionsPage.click("#dashboard-vocab-list .dashboard-vocab-delete");
  await optionsPage.waitForFunction(() =>
    document.querySelector('.stat-card-action[data-vocab-status="new"] .stat-num')?.textContent === "1");
  assert(true, "新增状态操作后仍可删除选中的生词");
  await optionsPage.screenshot({ path: "/tmp/bai-it-dashboard-vocab.png", fullPage: true });
  assert(optionsErrors.length === 0, "总览词表交互期间控制台无错误");

  const modelPage = await browser.newPage();
  await modelPage.setViewport({ width: 1328, height: 708, deviceScaleFactor: 1 });
  await modelPage.setRequestInterception(true);
  let kimiCodingModelRequests = 0;
  modelPage.on("request", request => {
    if (request.url() === "https://api.kimi.com/coding/v1/models") {
      kimiCodingModelRequests += 1;
      request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) });
      return;
    }
    if (request.url() === "https://api.kimi.com/coding/v1/chat/completions") {
      request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: "OK" } }] }) });
      return;
    }
    if (request.url() === "https://api.minimaxi.com/v1/models") {
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [
          { id: "MiniMax-M2.7" },
          { id: "MiniMax-M2.7-highspeed" },
          { id: "speech-2.8-hd" },
        ] }),
      });
      return;
    }
    if (request.url() === "https://api.minimaxi.com/v1/chat/completions") {
      request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: "OK" } }] }) });
      return;
    }
    if (request.url() === "https://api.xiaomimimo.com/v1/models" ||
        request.url() === "https://token-plan-cn.xiaomimimo.com/v1/models") {
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [
          { id: "mimo-v2.5" },
          { id: "mimo-v2.5-pro" },
          { id: "mimo-v2.5-asr" },
          { id: "mimo-v2.5-tts" },
        ] }),
      });
      return;
    }
    if (request.url() === "https://api.xiaomimimo.com/v1/chat/completions" ||
        request.url() === "https://token-plan-cn.xiaomimimo.com/v1/chat/completions") {
      request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: "OK" } }] }) });
      return;
    }
    if (request.url() === "https://open.bigmodel.cn/api/paas/v4/models") {
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [
          { id: "glm-5.2" },
          { id: "glm-4.7" },
          { id: "glm-4.6v" },
          { id: "embedding-3" },
        ] }),
      });
      return;
    }
    if (request.url() === "https://open.bigmodel.cn/api/coding/paas/v4/models") {
      request.respond({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [
          { id: "GLM-5.1" },
          { id: "GLM-4.7" },
          { id: "GLM-4.6V" },
          { id: "cogview-4" },
        ] }),
      });
      return;
    }
    if (request.url() === "https://open.bigmodel.cn/api/paas/v4/chat/completions" ||
        request.url() === "https://open.bigmodel.cn/api/coding/paas/v4/chat/completions") {
      request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }) });
      return;
    }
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
  await modelPage.evaluate(() => { window.location.hash = "dashboard"; });
  await modelPage.waitForSelector(".stat-card");
  await modelPage.evaluate(() => { window.location.hash = "settings"; });
  await modelPage.waitForSelector(".settings-select");
  assert(
    await modelPage.$eval(".settings-select", select => select.value) === "deepseek-v4-flash",
    "离开再进入设置页仍显示已保存的动态模型",
  );
  assert(
    await modelPage.$$eval(".settings-select option", options => options.map(option => option.value).join(",")) ===
      "deepseek-v4-flash,deepseek-v4-pro",
    "离开再进入设置页仍保留完整动态模型目录",
  );
  await modelPage.reload({ waitUntil: "domcontentloaded" });
  await modelPage.waitForFunction(() =>
    document.querySelector(".settings-provider-btn.active")?.getAttribute("data-provider") === "deepseek");
  await modelPage.waitForSelector(".settings-select");
  assert(
    await modelPage.$$eval(".settings-select option", options => options.map(option => option.value).join(",")) ===
      "deepseek-v4-flash,deepseek-v4-pro",
    "关闭并重新打开管理页后仍保留完整动态模型目录",
  );

  const verifyNewProvider = async ({ provider, key, placeholder, expectedModels }) => {
    await modelPage.click(`.settings-provider-btn[data-provider="${provider}"]`);
    await modelPage.waitForFunction(expected =>
      document.querySelector(".settings-provider-btn.active")?.getAttribute("data-provider") === expected,
    {}, provider);
    assert(
      await modelPage.$eval(".settings-input", input => input.getAttribute("placeholder")) === placeholder,
      `${provider} 显示专用 Key 提示`,
    );
    await modelPage.$eval(".settings-input", (input, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, key);
    await modelPage.click(".settings-verify-btn");
    await modelPage.waitForFunction(() =>
      document.querySelector(".settings-verify-result.ok")?.textContent?.includes("连接成功"));
    const models = await modelPage.$$eval(".settings-select option", options => options.map(option => option.value));
    assert(models.join(",") === expectedModels.join(","), `${provider} 显示正确文本模型`);
  };

  await verifyNewProvider({
    provider: "kimi_coding",
    key: "kimi-code-key",
    placeholder: "填入 Kimi Code API Key",
    expectedModels: ["kimi-for-coding", "k3", "kimi-for-coding-highspeed"],
  });
  assert(kimiCodingModelRequests === 0, "Kimi for Coding 使用官方固定模型清单，不请求模型目录");
  await verifyNewProvider({
    provider: "minimax",
    key: "minimax-regular-key",
    placeholder: "填入 MiniMax API Key",
    expectedModels: ["MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
  });
  await verifyNewProvider({
    provider: "minimax_coding",
    key: "sk-cp-minimax-key",
    placeholder: "填入 sk-cp-...",
    expectedModels: ["MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
  });
  await verifyNewProvider({
    provider: "mimo",
    key: "sk-mimo-key",
    placeholder: "填入 sk-...",
    expectedModels: ["mimo-v2.5", "mimo-v2.5-pro"],
  });
  await verifyNewProvider({
    provider: "mimo_coding",
    key: "tp-mimo-key",
    placeholder: "填入 tp-...",
    expectedModels: ["mimo-v2.5", "mimo-v2.5-pro"],
  });
  await verifyNewProvider({
    provider: "glm",
    key: "glm-regular-key",
    placeholder: "填入智谱 API Key",
    expectedModels: ["glm-5.2", "glm-4.7"],
  });
  await verifyNewProvider({
    provider: "glm_coding",
    key: "glm-coding-key",
    placeholder: "填入 GLM Coding API Key",
    expectedModels: ["GLM-4.7", "GLM-5.1"],
  });
  assert(
    await modelPage.$eval(".settings-subscription-notice", notice => notice.textContent?.includes("服务条款")),
    "订阅入口显示用途限制提示",
  );
  const newProviderKeys = await controlPage.evaluate(async () =>
    (await chrome.storage.local.get("llmApiKeys")).llmApiKeys);
  assert(newProviderKeys.kimi_coding === "kimi-code-key", "Kimi Coding Key 独立保存在 local storage");
  assert(newProviderKeys.minimax === "minimax-regular-key", "MiniMax 普通 Key 独立保存");
  assert(newProviderKeys.minimax_coding === "sk-cp-minimax-key", "MiniMax Coding Key 独立保存");
  assert(newProviderKeys.mimo === "sk-mimo-key", "MiMo 普通 Key 独立保存");
  assert(newProviderKeys.mimo_coding === "tp-mimo-key", "MiMo Coding Key 独立保存");
  assert(newProviderKeys.glm === "glm-regular-key", "GLM 普通 Key 独立保存");
  assert(newProviderKeys.glm_coding === "glm-coding-key", "GLM Coding Key 独立保存");
  await modelPage.screenshot({ path: "/tmp/bai-it-dynamic-models.png", fullPage: true });

  await controlPage.evaluate(async () => {
    await chrome.storage.sync.set({ appearance: "system" });
    await chrome.storage.sync.remove("tooltipShortcuts");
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
