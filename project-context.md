# Chai / 拆 V2.0.4 项目上下文

> 下一次 Codex 会话的权威恢复入口。用于快速了解当前版本、整体架构、关键决策、已完成工作、重要文件和发布方式。
>
> 最后更新：2026-07-26

## 1. 当前状态

- 项目：Chai（中文品牌“拆”），纯本地 Chrome Manifest V3 英文阅读扩展。
- 本地目录：`/Users/luqiming/Downloads/work/codex/baitr/Chai-2.0`
- Public 仓库：<https://github.com/luqiming19820311/Chai>
- 默认分支：`main`
- 当前开发分支：`codex/fix-reddit-word-tooltip`
- V2.0.3 源分支：`codex/fix-kimi-coding-word-analysis`
- Manifest 版本：`2.0.4`
- 本地 Chrome / Edge 安装包：`/Users/luqiming/Downloads/work/codex/baitr/安装文件/Chai-V2.0.4.zip`
- Release Tag：`V2.0.4`
- Release：<https://github.com/luqiming19820311/Chai/releases/tag/V2.0.4>
- Chrome / Edge 安装包：`Chai-V2.0.4.zip`
- Firefox 安装包：`Chai-Firefox-V2.0.4.zip`
- Firefox 审核源码包：`Chai-Source-V2.0.4.zip`
- 本地安装包目录：`/Users/luqiming/Downloads/work/codex/baitr/安装文件`

新会话接手后先执行：

```bash
cd /Users/luqiming/Downloads/work/codex/baitr/Chai-2.0
git status -sb
git log --oneline --decorate -8
git remote -v
npm install
npm run typecheck
npm test
npm run build
npm run test:acceptance
```

## 2. V2.0.4 发布备注

### 新增

- 设置页“外观”下新增“快捷键设置”，可分别录制“拆词”和“句型分析”组合键。
- 组合键按下后先显示草稿，点击录制框外部才写入 `chrome.storage.sync`；Esc 取消，Backspace/Delete 清空，重复组合拒绝。
- 快捷键只在当前生词 Tooltip 可见且扩展可用时生效，直接复用现有拆词和句型分析动作。
- 网页输入框、可编辑区域、输入法组合、重复按键、Tooltip 隐藏以及标签页暂停/扩展停用时不会误触。

### 修复

- 修复 Provider 连接后能够获取模型列表，但关闭并重新打开管理页后动态模型目录丢失的问题。
- 修复 Reddit 等站点正文链接使用 `pointer-events: none` 时，标记单词无法接收悬停事件的问题；点击保护仅作用于该类链接内的单词。
- 修复 Reddit 标题存在绝对定位覆盖层时，标题虽然生成标记但无法悬停翻译的问题。
- 修复标题和正文内嵌套结构、旧式混合块容器的直属文本没有生成虚线标记及翻译的问题。
- 修复 Kimi for Coding 连接测试成功，但 Tooltip“拆词”无法返回 AI 解释的问题。
- 修复同一 Provider 下“句型分析”无法输出句子结构和整句翻译的问题。
- Kimi Coding 请求不再发送与思考模型冲突的固定 `temperature`。
- 为 Kimi Coding 的拆词和句型分析分别提供 16,000 tokens 输出预算和 60 秒超时；其他 Provider 参数保持不变。

### 已知问题

- 猜字查词时的反应速度仍可能较慢。客户端已经按 Provider 设置输出预算、超时并取消过期请求，但实际速度仍受模型思考过程、Provider 负载、网络区域和限流影响。

## 3. 产品定位与范围

Chai 帮助用户在英文网页内完成三类任务：

- 阅读：自动识别复杂长句并按逻辑关系拆分。
- 理解：离线标注生词、音标和释义，并可调用用户选择的大模型做拆词或句型分析。
- 学习：主动收藏生词、标记掌握、查看总览和每日回味。

项目无开发者后端、无登录、无遥测。只有用户主动配置并调用第三方 LLM 时，当前单词、句子或选区文本才会由浏览器直接发送给所选 Provider。

## 4. 整体架构

```text
英文网页
  │
  ▼
Content Script（src/content）
  ├─ DOM 扫描与 MutationObserver 增量处理
  ├─ 本地长句识别、拆分、词形还原和离线释义
  ├─ Tooltip、发音、拆词、句型分析、生词与掌握操作
  ├─ Tooltip 快捷键监听、实时配置同步和输入区避让
  ├─ 页面级拆词缓存和过期响应保护
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker（src/background）
  ├─ 全局、站点和标签页状态协调
  ├─ 同标签页最新分析请求优先与 AbortSignal
  ├─ Provider 请求、连接测试和模型目录
  ├─ 生词、语境和学习记录写入
  └─ IndexedDB / chrome.storage 协调

Popup（src/popup）
  └─ 总开关、站点开关、拆分力度和显示方式

Options（src/options，React）
  ├─ 总览：生词/已掌握统计、AI 解释、迁移、删除、刷新
  ├─ 每日回味：今日加入与今日掌握
  └─ 设置：Provider、模型、连接测试、主题、Tooltip 快捷键
```

### 4.1 构建边界

- Background Service Worker 使用 ESM，满足 MV3 `type: module`。
- Content Script、Popup、Options 使用 IIFE，避免 Chrome Content Script ESM 限制。
- `build.mjs` 使用 ESBuild，并复制 HTML、CSS、图标和 `data/*.json` 到 `dist/`。
- 发布 ZIP 直接打包 `dist/` 内容，`manifest.json` 必须位于 ZIP 根目录。

### 4.2 存储边界

- IndexedDB `openen-data`：`vocab`、`vocab_contexts`、`patterns`、`pattern_examples`、`learning_records`、`settings`、`weekly_reports`、`review_items`、`wallpaper_records`、`pending_sentences`。
- `chrome.storage.local`：API Key、已掌握词快照和本地状态。
- `chrome.storage.sync`：主题、显示方式、词汇档位、Provider、模型和 `tooltipShortcuts` 等非敏感偏好。
- `chrome.storage.session`：标签页暂停状态。

## 5. 关键决策

### 5.1 本地优先

- 自动扫描、基础拆句、生词过滤、词形还原、音标和词典释义优先使用本地代码与离线数据。
- API Key 只写入 `chrome.storage.local`，不得进入 URL、同步存储、日志或仓库。
- Gemini Key 使用 `x-goog-api-key` 请求头发送。

### 5.2 Provider 统一注册

- `src/shared/providers.ts` 是 Provider 标签、Endpoint、默认模型、订阅属性和目录策略的单一来源。
- 普通 API 与 Coding / Token Plan API 使用独立配置槽，Key、模型和验证状态不能互相覆盖。
- Kimi for Coding 使用固定官方模型清单；GLM、MiniMax、MiMo 使用各自国内 Endpoint 拉取文本模型。
- Coding 入口必须保留订阅标识、专用 Key 提示和用途限制说明。
- 上游 HTTP 错误统一映射，不向页面或 Tooltip 暴露响应正文。

### 5.3 Tooltip 交互与请求并发

- 拆词与句型分析使用 Pointer Events，保持互斥展开，并阻止按钮下方标注词抢占 hover。
- 句型分析坚持“选区优先，当前整句兜底”。
- 同一标签页的新分析会取消旧请求；不同标签页互不影响。
- 拆词结果使用页面级缓存；切词、失败或过期响应必须清空当前可收藏解释，避免串词。
- 拆词和句型分析默认限制输出并设置超时；GLM 使用非思考模式及独立预算，Kimi Coding 保持思考模式且不显式传入 `temperature`。
- Kimi Coding 的 `reasoning_content` 与最终内容共享输出预算，因此拆词和句型分析使用 16,000 tokens / 60 秒；其他 Provider 继续使用原参数。
- Provider 实际响应速度仍不可由客户端完全控制，速度问题应同时检查模型思考、重复请求、超时和网络。
- Tooltip 快捷键按 `KeyboardEvent.code` 匹配，至少包含 Meta、Ctrl 或 Alt，并通过独立 `tooltipShortcuts` 同步设置实时更新。
- 快捷键直接调用现有 handler，必须继续保留拆词/句型分析互斥、选区优先、缓存和过期响应保护；不得退回模拟 DOM 点击。
- 仅在扩展启用、标签页未暂停、Tooltip 可见且存在当前单词时消费匹配事件；输入区和可编辑区域始终避让。

### 5.4 生词与 AI 解释分层保存

- 用户点击“+ 生词”才设置 `saved_at`，自动 encounter 不能进入主动生词统计。
- `vocab.definition` 始终保存离线词典释义。
- `vocab_contexts.context_definition` 优先保存当前成功的拆词 AI 解释；没有 AI 解释时回退为词典释义。
- 收藏动作不额外请求或等待 AI；缓存命中的成功解释也可以收藏。
- 不修改 IndexedDB 版本或表结构，不迁移历史数据。
- 总览与每日回味都从 `vocab_contexts` 读取最近一次有效、且不同于词典回退值的语境解释，并以“AI 解释”展示。
- 每日回味只复用已保存解释，不发起新的模型请求；没有有效解释时维持原词卡布局。

### 5.5 发布与交接

- `project-context.md` 是规范文件名；用户口述的 `project -context.md` 不另建重复文件。
- 版本号必须在 `manifest.json`、Tag、Release 标题、安装包和本文件中一致。
- 不提交 `.env`、API Key、`node_modules`、`dist`、本地 ZIP 或 `_local`。

## 6. V2.0.4 已完成部分

### V2.0.4：Tooltip 快捷键设置

- `src/shared/keyboard-shortcuts.ts`：快捷键类型、校验、展示、匹配、同步存储和实时变更绑定。
- `src/options/components/KeyboardShortcutSettings.tsx`：两项录制器、失焦保存、取消、清空、冲突和错误反馈。
- `src/content/tooltip-shortcuts.ts`：捕获阶段监听、运行状态守卫、输入区避让和直接动作分发。
- 设置布局宽屏双列、窄屏单列，并复用现有主题变量。
- 新增 22 项快捷键单元测试，并通过完整 Chrome 验收。

### 模型目录持久化

- 动态模型列表与当前 Provider 配置一同保存，重新打开或刷新管理页时从持久化缓存恢复。
- 缓存按 Provider 隔离；切换 Provider 不会显示其他 Provider 的目录，也不会覆盖用户当前选择。
- 连接成功后仍会刷新官方模型目录，并继续执行文本模型过滤和当前模型保留规则。

### 标题、正文与嵌套文本扫描

- `.enlearn-word` 显式恢复 `pointer-events: auto`，保证其位于 Reddit 的不可命中链接中时仍可悬停。
- 仅当单词位于 `pointer-events: none` 的链接内时阻止默认跳转，普通网页链接行为保持不变。
- Reddit 标题选择器覆盖帖子列表与详情页的实际标题结构，并规避绝对定位覆盖层造成的命中问题。
- 新增统一文本候选筛选：扫描块级元素的直属英文文本，同时跳过按钮、表单控件、脚本、代码和已处理节点。
- 对混合容器的直属文本使用保持行内布局的包装节点，支持“段落 + 列表/表格/按钮”共存的旧式页面。
- 停用扩展或清理页面时恢复原始文本结构，不改变站点自身 DOM 语义和其他页面功能。

### Kimi for Coding 兼容性修复

- Kimi Coding OpenAI-compatible 请求使用官方 Endpoint：`https://api.kimi.com/coding/v1/chat/completions`。
- 真实分析请求不再携带固定 `temperature: 0.1`，保留 Kimi Coding 模型默认思考行为。
- 拆词从普通 Provider 的 320 tokens / 15 秒切换为 Kimi 专属 16,000 tokens / 60 秒。
- 句型分析从普通 Provider 的 900 tokens / 25 秒切换为 Kimi 专属 16,000 tokens / 60 秒。
- 连接测试、拆词和句型分析使用同一 Provider 配置，但分别保留适合各自用途的请求大小。
- 浏览器验收模拟 Kimi 接口严格拒绝错误参数，并验证拆词解释、句子结构与整句翻译均能渲染。

### Provider 与设置

- Provider 从 5 个扩展到 12 个，新增 Kimi/GLM/MiniMax/MiMo 的普通或 Coding 入口。
- 设置页按两组排列 Provider；订阅入口显示“订阅”标识和官方用途限制。
- 旧配置读取时自动补齐新 Provider，不覆盖已有 Key 与模型。
- 动态模型目录按 Provider 隔离缓存，切换 Provider 或重新进入设置页不会回退到错误模型。
- 新增文本模型过滤和安全错误映射；连接测试使用最小生成请求。

### 生词 AI 解释

- Tooltip 保存当前“单词 + 原句”的成功 AI 解释，缓存命中同样有效。
- 切词、失败和过期响应会清空解释快照，避免把上一词解释写到下一词。
- `addToVocab` 内部消息增加可选 `explanation`，后台映射为 `contextDefinition`。
- 数据库事务分别保存词典释义和 AI 语境解释；无 AI 时安全回退。
- 总览与每日回味词卡保留词典释义，并追加可换行的 AI 解释区域。

### 回归与稳定性

- 保留 Tooltip 发音、句型分析、掌握、生词、缓存和点击防串词行为。
- 总览刷新保留主动生词筛选，新增“刷新中… / 已刷新 / 刷新失败”反馈，数据未变化时也能确认操作已完成。
- 总览当前展开的生词/已掌握词表由 App 持有，跨 Tab 切换仍保留；只有点击“收起”才关闭。
- 保留总览批量掌握、移回生词、删除和已掌握同步逻辑。
- 保留每日回味原有双栏、筛选、选择和删除逻辑，只为存在解释的词卡追加 AI 解释文字。
- 浏览器验收使用本地模拟模型验证“拆词 → 缓存 → + 生词 → IndexedDB → 总览展示”完整链路。

## 7. 重要文件修改记录

### Provider 与配置

- `src/shared/providers.ts`：12 个 Provider 的类型、顺序、Endpoint、默认模型、订阅和目录策略。
- `src/shared/provider-errors.ts`：安全的 HTTP 错误分类和提示。
- `src/shared/analysis-types.ts`：拆词与句型分析响应类型。
- `src/shared/types.ts`：共享类型转出与内部消息定义。
- `src/shared/config-storage.ts`：普通/Coding Provider 配置补齐与独立 Key 存储。
- `src/shared/provider-models.ts`：模型过滤、动态目录和当前模型保留。
- `src/shared/llm-connection.ts`：各 Provider 连接测试和最小请求。
- `src/shared/llm-adapter.ts`：Provider 请求参数和结构化输出。
- `src/shared/word-analysis.ts`：Kimi Coding 拆词专属输出预算、超时和响应解析。
- `src/shared/sentence-structure-analysis.ts`：Kimi Coding 句型分析专属输出预算与超时。
- `src/options/constants.ts`、`src/options/tabs/Settings.tsx`、`options.css`：两组 Provider、订阅标识、专用提示和设置样式。

### 拆词收藏

- `src/content/word-tooltip.ts`：维护可收藏 AI 解释快照，并随 `addToVocab` 发送。
- `src/content/word-tooltip-view.ts`：校验解释与当前单词、原句一致且非空。
- `src/background/index.ts`：转发 `explanation` 到数据库输入。
- `src/shared/db.ts`：在同一事务中保存词典释义和 AI 语境解释。
- `src/options/dashboard-vocab.ts`：选择最近一次有效语境解释并保持词典释义不变。
- `src/options/hooks/useDashboardData.ts`：同时读取 `vocab` 与 `vocab_contexts`。
- `src/options/components/VocabPill.tsx`、`src/options/tabs/Dashboard.tsx`、`options.css`：总览显示可换行 AI 解释。
- `src/options/hooks/useReviewData.ts`、`src/options/tabs/DailyReview.tsx`：每日回味复用已保存 AI 解释并保持原交互。

### 网页文本扫描与 Tooltip

- `src/content/text-candidates.ts`：统一判断可扫描文本、混合块直属文本和应跳过的交互/代码节点。
- `src/content/index.ts`：接入文本候选扫描、Reddit 标题处理、增量观察与停用清理。
- `src/content/styles.ts`：恢复标记词命中检测，并保持嵌套文本包装的原始行内布局。
- `src/content/word-tooltip.ts`：对 `pointer-events: none` 链接内的标记词增加严格限定的点击保护。
- `src/options/tabs/Settings.tsx`：管理页初始化时恢复当前 Provider 的持久化模型目录。

### 测试与文档

- `src/__tests__/keyboard-shortcuts.test.ts`、`shortcut-recorder.test.ts`、`keyboard-shortcut-settings.test.ts`、`tooltip-shortcuts.test.ts`：快捷键核心、录制器、设置 UI 和网页守卫。
- `src/__tests__/word-tooltip-view.test.ts`：成功、缓存、空白、失败、切词和过期解释回归。
- `src/__tests__/llm-adapter.test.ts`：验证 Kimi Coding 不发送冲突的固定 `temperature`。
- `src/__tests__/word-analysis.test.ts`：验证 Kimi Coding 拆词预算、超时和响应解析。
- `src/__tests__/sentence-structure-analysis.test.ts`：验证 Kimi Coding 句型分析预算、超时和结构化结果。
- `src/__tests__/db.test.ts`：词典/AI 分层、回退和重复遇词回归。
- `src/__tests__/dashboard-vocab.test.ts`：总览语境合并和词典回退去重。
- `src/__tests__/config-storage.test.ts`、`provider-models.test.ts`、`llm-connection.test.ts` 等：新增 Provider 配置与模型回归。
- `tests/acceptance/browser-test.mjs`：完整 Tooltip、IndexedDB、总览、Popup、每日回味和 12 Provider 验收；覆盖模型目录重开恢复、Reddit 标题/正文悬停、链接点击保护、嵌套及混合块直属文本扫描。
- `docs/architecture.md`、`docs/design.md`、`docs/testing.md`：同步架构、设计和测试约定。
- `manifest.json`：当前本地安装包版本为 `2.0.4`。

## 8. 验证门禁

发布前必须运行：

```bash
npm run typecheck
npm test
npm run release
npm run test:acceptance
git diff --check
unzip -t /Users/luqiming/Downloads/work/codex/baitr/安装文件/Chai-V2.0.4.zip
```

V2.0.3 验证基线：

- TypeScript 类型检查通过。
- 34 个测试文件、414 个单元测试通过。
- Chrome 真实浏览器验收通过，包含 Kimi Coding 拆词、句型分析、生词 AI 解释和全部相邻功能。
- ZIP 必须通过完整性检查，且解压目录与最终 `dist/` 一致。

当前 `codex/fix-reddit-word-tooltip` 的 V2.0.4 验证基线：

- TypeScript 类型检查和构建通过。
- 38 个测试文件、437 个单元测试通过。
- Chrome 真实浏览器验收通过，覆盖快捷键、模型目录持久化、Reddit 标题/正文、嵌套及混合块文本扫描、Tooltip 操作和全部原有回归。
- BandwagonHost 实际页面的 5 个目标文本区域均生成带中文释义的标记，并保持原有行内布局。

## 9. Git 与发布策略

- `origin`：`https://github.com/luqiming19820311/Chai.git`
- Public 仓库默认分支：`main`
- V2.0.4 源分支：`codex/fix-reddit-word-tooltip`
- Tag：`V2.0.4`
- Release 标题：`Chai V2.0.4`
- Release 附件：`Chai-V2.0.4.zip`、`Chai-Firefox-V2.0.4.zip`、`Chai-Source-V2.0.4.zip`
- Commit message 使用英文类型和中文描述。

## 10. 下一会话注意事项

- 优先读取本文件，再核对 `git status -sb`、Tag、Release 和远程默认分支。
- 猜字查词速度较慢是当前已知问题；先测量 Provider 请求耗时、模型输出长度、超时、重复请求和用户网络，不要只改前端动画。
- Kimi Coding 当前必须保持模型默认 `temperature`；拆词和句型分析的 16,000 tokens / 60 秒是 Provider 专属兼容策略，不要扩散到其他 Provider。
- 新 Provider 必须继续从共享 registry 派生，不能在设置页重复硬编码。
- 普通版与 Coding 订阅版的 Key、模型、Endpoint 和用途提示必须保持隔离。
- Tooltip 拆词与句型分析必须互斥；选区优先、整句兜底和过期响应保护不能移除。
- 调整网页扫描时必须继续跳过脚本、样式、代码、表单控件和扩展自身节点；混合容器只处理直属文本，避免重复包装或破坏页面交互。
- Reddit 的命中恢复和点击保护必须保持严格限定，不能全局阻止普通链接跳转。
- 收藏时词典释义与 AI 解释必须分别存储；总览与每日回味都显示已有解释，但不得因此重新请求模型。
- 不修改 IndexedDB schema；如确需修改公共数据结构或 schema，先征得用户确认。
- 修改后至少运行类型检查、单元测试、构建和完整 Chrome 验收。
