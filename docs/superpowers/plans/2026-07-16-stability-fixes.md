# Stability Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按代码分析报告的优先级修复配置、学习数据、隐私安全、状态管理、性能和验收测试问题，并逐项验证。

**Architecture:** 保留现有 Chrome MV3 四入口架构。本轮优先把共享规则提取到可单测模块，让 Background、Options 和 Content 使用同一套行为；每项修改先建立回归测试，再做最小实现。

**Tech Stack:** TypeScript, React 19, Chrome Extension MV3, IndexedDB, esbuild, Vitest, Puppeteer

## Global Constraints

- 中文沟通；代码、命令、日志和变量名使用英文。
- 不修改数据库 schema 或公共消息结构，除非已有消息可表达修复行为。
- 不硬编码密钥，不提交 `.env`，不在日志中输出敏感信息。
- 每个问题独立执行 RED、GREEN 和回归验证。
- 当前目录不是 Git 工作树，因此不执行 commit/push。

---

### Task 1: 默认配置与类型门禁

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/background/index.ts`
- Modify: `src/options/hooks/useConfig.ts`
- Modify: `src/options/exampleData.ts`
- Modify: `src/options/components/GlassCard.tsx`
- Modify: `package.json`
- Test: `src/__tests__/options-logic.test.ts`

**Interfaces:**
- Produces: `normalizeConfig(raw: Partial<BaitConfig> | undefined): BaitConfig`

- [ ] 写入新装空配置、部分配置和嵌套 provider 合并测试。
- [ ] 运行定向测试，确认因 `normalizeConfig` 不存在而失败。
- [ ] 实现共享配置归一化并接入 Background/Options。
- [ ] 补齐示例字段和 `GlassCard.style` 类型。
- [ ] 增加 `typecheck`，让 `release` 在测试前执行类型检查。
- [ ] 运行定向测试、`npm run typecheck`、全量测试和构建。

### Task 2: 无 API 分析状态与 Provider 同步

**Files:**
- Create: `src/options/logic.ts`
- Modify: `src/options/hooks/useOnboardingState.ts`
- Modify: `src/options/hooks/useSentences.ts`
- Modify: `src/options/tabs/Settings.tsx`
- Modify: `src/background/index.ts`
- Test: `src/__tests__/options-logic.test.ts`

**Interfaces:**
- Produces: `deriveOnboardingMode(hasApi, pendingCount, analyzedCount)` and `shouldAnalyzePending(hasApi, isExample)`.

- [ ] 写入无 API 时保留示例模式、不触发分析，以及配置加载后选中 active provider 的测试。
- [ ] 运行定向测试确认 RED。
- [ ] 实现纯逻辑并接入 hooks；Background 对无 Key 请求发明确失败消息。
- [ ] 运行定向测试、类型检查和全量测试。

### Task 3: 生词数据闭环

**Files:**
- Modify: `src/shared/db.ts`
- Modify: `src/background/index.ts`
- Test: `src/__tests__/db.test.ts`

**Interfaces:**
- Produces: `recordVocabEncounter(db, word, definition, sentence, sourceUrl)`；已有词增加次数和上下文，新词创建记录。

- [ ] 写入新词创建、重复遭遇计数、上下文记录和已掌握状态保持测试。
- [ ] 运行定向测试确认 RED。
- [ ] 实现事务安全的词汇记录服务，并在保存句子与完整分析后接入。
- [ ] 运行定向测试、类型检查和全量测试。

### Task 4: API Key 本地存储与安全渲染

**Files:**
- Create: `src/shared/config-storage.ts`
- Create: `src/options/format-expression.tsx`
- Modify: `src/background/index.ts`
- Modify: `src/options/hooks/useConfig.ts`
- Modify: `src/options/tabs/Sentences.tsx`
- Modify: `PRIVACY.md`
- Modify: `docs/architecture.md`
- Test: `src/__tests__/config-storage.test.ts`
- Test: `src/__tests__/format-expression.test.tsx`

**Interfaces:**
- Produces: local-only LLM credential storage and escaped limited-markup rendering.

- [ ] 写入 sync/local 分离与恶意 HTML 保持纯文本的测试。
- [ ] 运行测试确认 RED。
- [ ] 将 LLM 凭据迁至 `chrome.storage.local`，偏好继续使用 sync；读取时迁移旧值并删除 sync 中的 Key。
- [ ] 删除 `dangerouslySetInnerHTML`，改用受限 React 节点渲染。
- [ ] 更新隐私和架构文档为实际行为。
- [ ] 运行定向测试、类型检查、全量测试和构建。

### Task 5: Background 批处理与页面状态

**Files:**
- Create: `src/background/batch-queue.ts`
- Create: `src/background/tab-state.ts`
- Modify: `src/background/index.ts`
- Test: `src/__tests__/batch-queue.test.ts`
- Test: `src/__tests__/tab-state.test.ts`

**Interfaces:**
- Produces: 支持重复句子的请求队列；以 site-disabled 优先于 paused 的明确状态解析。

- [ ] 写入重复句子两个 Promise 都完成、禁用优先级、重新启用清除暂停的测试。
- [ ] 运行测试确认 RED。
- [ ] 实现并接入两个纯模块，暂停状态写入 `chrome.storage.session`。
- [ ] 运行定向测试、类型检查和全量测试。

### Task 6: Content Script 增量扫描与死代码清理

**Files:**
- Create: `src/content/scan-candidates.ts`
- Modify: `src/content/index.ts`
- Test: `src/__tests__/scan-roots.test.ts`

**Interfaces:**
- Produces: 从新增 DOM 子树收集候选元素的纯函数；MutationObserver 不再每次扫描全页面。

- [ ] 写入新增子树候选去重和忽略插件 DOM 的测试。
- [ ] 运行测试确认 RED。
- [ ] 接入增量扫描，删除未连接的 IntersectionObserver/pending queue 路径。
- [ ] 运行定向测试、类型检查、全量测试和构建并记录 bundle 大小。

### Task 7: 浏览器验收脚本与最终门禁

**Files:**
- Add: `tests/acceptance/browser-test.mjs`
- Delete: 旧的分散式、依赖外网或过期 selector 的验收脚本
- Modify: `package.json`
- Modify: `docs/testing.md`

**Interfaces:**
- Produces: 与当前 DOM 一致的无网络本地验收入口 `npm run test:acceptance`。

- [ ] 先运行旧脚本或静态契约检查，记录旧 selector 失败。
- [ ] 更新 Popup、Options 和 onboarding 验收到当前 UI；移除不存在的模式判断和测试钩子。
- [ ] 增加本地 fixture 页面，覆盖新装默认值、无 API、暂停恢复和动态内容。
- [ ] 运行类型检查、212+ 单元测试、构建和可运行的浏览器验收。
- [x] 检查并清理旧 selector、AES 声明及已废弃的双模式表述。
