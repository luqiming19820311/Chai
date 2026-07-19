# Chai / 拆 V2.0.1 项目上下文

> 下一次 Codex 会话的权威恢复入口。用于快速了解项目状态、架构、关键决策、已完成修复、验证结果与发布方式。
>
> 最后更新：2026-07-19
>
> 当前版本：**V2.0.1**（Chrome Manifest：`2.0.1`）

## 1. 新会话快速入口

项目目录：

```text
/Users/luqiming/Downloads/work/codex/baitr/Chai-2.0
```

接手后先执行：

```bash
cd /Users/luqiming/Downloads/work/codex/baitr/Chai-2.0
git status -sb
git log --oneline --decorate -8
git remote -v
npm run typecheck
npm test
npm run build
npm run test:acceptance
```

发布信息：

- Public 仓库：<https://github.com/luqiming19820311/Chai>
- Release：<https://github.com/luqiming19820311/Chai/releases/tag/V2.0.1>
- 默认分支：`main`
- Tag：`V2.0.1`
- Chrome / Edge 安装包：`Chai.zip`
- Firefox 安装包：`Chai-Firefox.zip`
- 本地安装包目录：`/Users/luqiming/Downloads/work/codex/baitr/安装文件`

## 2. 产品定位

Chai（中文品牌“拆”）是一个纯本地 Chrome Manifest V3 英文阅读扩展，帮助用户在当前网页内拆解英文长句、理解生词并管理学习进度。

核心能力：

- 自动拆长句：本地识别复杂长句并按逻辑关系分块。
- 标注生词：离线词典、音标、释义和词形还原。
- 拆词：结合当前句子解释单词的语境含义。
- 句型分析：选区优先、当前整句兜底，分析句子结构与翻译。
- 学习管理：生词、已掌握词和每日回味。
- 多模型支持：Gemini、ChatGPT、DeepSeek、Qwen、Kimi，并可动态获取当前 Key 可用的文本模型。

项目无开发者后端、无账号系统。只有用户主动配置并调用第三方 LLM 时，相关文本才会从浏览器直接发送给所选 Provider。

## 3. V2.0.1 发布备注

### 修复

- 修复部分单词点击“拆词”后无反应、无法显示结果的问题。
- 修复同一交互缺陷导致“句型分析”偶发点击无反应的问题。
- 修复 DeepSeek 动态模型目录在切换 Provider 或离开设置页后丢失，模型又回退到 `deepseek-chat` 的问题。
- 动态模型目录继续保留，重新进入设置页后仍可切换 Flash、Pro 等已拉取模型；同一机制覆盖其他 Provider。

### 性能

- 缩短拆词输出并限制生成长度，减少等待时间。
- DeepSeek 请求关闭思考模式，连接测试改为 8 token 的最小探测请求。
- 拆词设置 15 秒超时，句型分析设置 25 秒超时，避免请求无限等待。
- 同一标签页的新交互会中止旧的拆词或句型分析请求，避免过期请求占用连接并拖慢最新操作。

## 4. V2.0.1 关键决策

### 4.1 Tooltip 点击可靠性

- 拆词和句型分析使用 Pointer Events，在 `pointerdown` 捕获指针、`pointerup` 执行动作。
- 按下按钮时立即取消 Tooltip 隐藏计时，避免鼠标事件与浮层消失竞态。
- 点击完成后，在指针没有实际移动前抑制底层单词的 hover 切换；移动超过 2px 后恢复正常 hover。
- 键盘触发仍走 `click`，保证可访问性；拆词与句型分析保持互斥展开。

### 4.2 请求并发与速度

- Background 按标签页维护最新交互请求；同页后发请求会中止先发请求，不同标签页互不影响。
- 拆词和句型分析共用带超时、支持外部 `AbortSignal` 的请求工具。
- 拆词输出限定为 2–3 句、最多 320 token；句型分析最多 900 token。
- DeepSeek 官方地址下显式设置 `thinking: { type: "disabled" }`，避免不必要的推理延迟。
- Provider 的真实网络速度仍取决于用户网络、API 区域、模型负载和限流；本项目只消除客户端额外等待与重复请求。

### 4.3 动态模型目录一致性

- 模型目录按 Provider 分开保存于设置页模块级缓存，页面 Tab 切换或组件重新挂载不会回到静态默认目录。
- 更新 Key、模型或测试结果时使用函数式状态更新，避免快速切换产生旧闭包覆盖新配置。
- 当前已选模型始终并入可选项，目录刷新前不会因静态列表缺少该模型而回退。
- 测试连接先拉取当前 Key 的真实模型目录，再使用最小生成请求验证所选模型权限。
- Gemini API Key 通过 `x-goog-api-key` 请求头发送，任何 Provider 的 Key 都不得进入日志或 Git。

### 4.4 本地优先与数据边界

- 自动扫描、基础拆句、生词过滤、词形还原、音标和释义优先使用本地逻辑与离线数据。
- API Key 仅写入 `chrome.storage.local`；非敏感偏好使用 `chrome.storage.sync`。
- 不新增后端、登录、遥测、公共消息结构或 IndexedDB schema。
- Tooltip 结果使用页面级缓存，不写入难句库或 IndexedDB。

## 5. 整体架构

```text
英文网页
  │
  ▼
Content Script（src/content）
  ├─ DOM 扫描与 MutationObserver 增量处理
  ├─ 本地拆句、词汇档位、lemma 与离线释义
  ├─ 单词 Tooltip / Pointer Action Binding
  ├─ 拆词 / 句型分析互斥面板与页面缓存
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker（src/background）
  ├─ 全局、站点和标签页状态协调
  ├─ LatestRequest：同页最新请求优先
  ├─ 拆句、拆词、句型分析消息处理
  ├─ Provider 请求与批处理队列
  └─ 学习记录与词汇状态同步
          │
          ├─ chrome.storage.sync：非敏感偏好
          ├─ chrome.storage.local：API Key、knownWords、统计
          ├─ chrome.storage.session：标签页暂停状态
          └─ IndexedDB openen-data：学习与词汇数据

Options（src/options，React）
  ├─ 总览：生词/已掌握统计、迁移、删除、刷新
  ├─ 每日回味：今日生词与今日掌握
  └─ 设置：Provider、动态模型目录、连接测试、外观
```

### 5.1 构建边界

- Background Service Worker 使用 ESM，满足 MV3 `type: module`。
- Content Script、Popup、Options 使用 IIFE，避免 Chrome Content Script ESM 限制。
- `build.mjs` 使用 ESBuild，并复制 HTML、CSS、图标和 `data/*.json` 到 `dist/`。
- 发布 ZIP 必须以 `manifest.json` 为根目录文件，不能额外嵌套 `dist/`。

### 5.2 数据存储

- IndexedDB `openen-data`：`vocab`、`vocab_contexts`、`sentences`、`pending_sentences`、`learning_records`、`patterns`、`pattern_examples`、`settings`、`weekly_reports`、`review_items`、`wallpaper_records`。
- `chrome.storage.local`：API Key、已掌握词快照和本地统计。
- `chrome.storage.sync`：主题、显示模式、词汇档位、Provider 和模型等非敏感偏好。

## 6. 已完成部分

### V2.0.1

- 完成 Tooltip 点击链路重构，修复拆词和句型分析偶发失效。
- 增加同标签页请求取消、统一超时与过期响应保护。
- 优化 DeepSeek 连接测试和生成参数，减少额外推理与响应体开销。
- 修复动态模型目录和模型选择在 Provider 切换、设置页重新进入时回退。
- 将相同模型配置更新机制用于 Gemini、ChatGPT、DeepSeek、Qwen、Kimi。
- 扩充单元测试与真实浏览器验收，覆盖重复点击、连续多词、拆词后句型分析、模型目录切换和重新进入设置页。

### V2.0.0 基线

- 产品品牌统一为“拆”，公开项目名升级为 Chai，视觉强调色统一为绿色。
- 离线数据改为扩展静态资源按需加载，避免大词典进入 JS bundle。
- Gemini API Key 改为请求头传递。
- 修复重复待分析句、掌握状态同步和本地日期问题。
- 保留自动拆句、三档力度、三档显示方式、八档词汇标注、学习管理和五家 LLM Provider。

## 7. 重要文件修改记录

### Tooltip 与交互

- `src/content/word-tooltip-actions.ts`：Pointer Events 动作绑定、指针捕获、点击后 hover 抑制和键盘回退。
- `src/content/word-tooltip.ts`：接入统一动作绑定，取消隐藏竞态，保持拆词与句型分析互斥。
- `src/content/word-tooltip-view.ts`：补充 Tooltip 动作目标判断。

### 请求与性能

- `src/background/latest-request.ts`：按页面中止过期交互请求。
- `src/background/index.ts`：拆词、句型分析接入最新请求控制与 `AbortSignal`。
- `src/background/word-analysis-handler.ts`、`sentence-structure-handler.ts`：向共享分析函数传递取消信号。
- `src/shared/llm-request.ts`：统一请求超时和调用方中止处理。
- `src/shared/llm-connection.ts`：最小连接探测，DeepSeek 关闭思考模式。
- `src/shared/llm-adapter.ts`：生成长度限制、DeepSeek 非思考参数和 Provider 对应 token 字段。
- `src/shared/word-analysis.ts`：拆词提示压缩为 2–3 句，15 秒超时、320 token。
- `src/shared/sentence-structure-analysis.ts`：25 秒超时、900 token。

### 设置与动态模型

- `src/options/hooks/useConfig.ts`：支持函数式 LLM 配置更新，避免旧状态覆盖。
- `src/options/logic.ts`：集中合并单个 Provider 配置。
- `src/options/tabs/Settings.tsx`：保留动态模型目录、稳定 Provider 切换、改用最小连接测试。
- `src/shared/provider-models.ts`：模型目录更新、当前模型合并与可用模型选择。

### 测试与版本

- `manifest.json`：版本更新为 `2.0.1`。
- `src/__tests__/latest-request.test.ts`、`llm-request.test.ts`、`llm-connection.test.ts`：新增并发、超时和连接探测测试。
- `src/__tests__/word-tooltip-view.test.ts`、`word-analysis.test.ts`、`sentence-structure-analysis.test.ts`：补充交互与请求参数回归。
- `src/__tests__/options-state.test.ts`、`provider-models.test.ts`：补充模型目录持久和 Provider 隔离回归。
- `tests/acceptance/browser-test.mjs`：增加连续单词拆词、句型分析、模型切换和设置页重新进入验收。

## 8. 验证与发布

发布门禁：

```bash
npm run typecheck
npm test
npm run build
npm run test:acceptance
git diff --check
```

V2.0.1 当前验证结果：

- TypeScript 类型检查通过。
- 347 项单元测试通过。
- Chrome 真实浏览器验收连续两轮通过。
- `npm run release` 通过，Chrome 与 Firefox 包完成构建。
- ZIP 完整性通过，Chrome 解压目录与 `dist/` 一致，`manifest.json` 位于根目录。

## 9. Git 与发布策略

- 开发/发布分支：`main`。
- Public `origin`：`https://github.com/luqiming19820311/Chai.git`。
- 历史远程：`legacy`、`legacy-v1.0.3`、`legacy-v1.0.4`。
- V2.0.1 使用 Tag `V2.0.1`，Release 标题为 `Chai V2.0.1`。
- Release 附件名为 `Chai.zip` 和 `Chai-Firefox.zip`。
- 版本号在 `manifest.json`、Tag、Release 标题和本文件中保持一致。
- 不提交 `.env`、API Key、`node_modules`、`dist`、本地 ZIP 或 `_local`。

## 10. 下一会话注意事项

- 用户口述的 `project -context.md` 对应本规范文件 `project-context.md`；不要创建重复的空格文件名。
- Tooltip 拆词与句型分析必须互斥；选区优先、当前整句兜底。
- Pointer 动作不能改回只依赖普通 `click`，否则会重新出现浮层消失和底层 hover 竞态。
- 动态模型目录必须按 Provider 隔离并在设置页重新进入后保留。
- 同标签页的新分析必须取消旧请求；不同标签页互不影响。
- API Key 不得进入 URL、同步存储、日志或仓库。
- 自动 encounter 不能计入主动生词；`saved_at` 是主动保存边界。
- 修改公共 API、数据结构或 IndexedDB schema 前需要先征得用户确认。
- 修改后至少运行类型检查、单元测试、构建和 Chrome 浏览器验收。
