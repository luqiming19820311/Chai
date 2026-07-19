# Chai / 拆 V2.0.0 项目上下文

> 用途：供下一次 Codex 会话直接加载，快速恢复当前状态、关键决策、整体架构、重要修改和发布流程。
>
> 最后更新：2026-07-19
>
> 当前版本：**V2.0.0**（Chrome Manifest：`2.0.0`）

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

V2.0.0 发布信息：

- Public 仓库：<https://github.com/luqiming19820311/Chai>
- Release：<https://github.com/luqiming19820311/Chai/releases/tag/V2.0.0>
- 默认分支：`main`
- Tag：`V2.0.0`
- Chrome / Edge 安装包：`Chai.zip`
- 本地安装包目录：`/Users/luqiming/Downloads/work/codex/baitr/安装文件/Chai.zip`

## 2. 产品定位

Chai（中文品牌“拆”）是一个纯本地 Chrome Manifest V3 英文阅读扩展，目标是让用户在不离开当前网页的情况下读懂英文长句、理解生词并管理学习进度。

核心能力：

- **自动拆长句**：打开英文网页后，本地识别复杂长句并按逻辑关系分块、缩进显示。
- **标注生词**：使用虚线标出可能的生词，悬浮显示离线音标与中文释义。
- **拆词**：在单词 Tooltip 中主动展开词义讲解；配置 API Key 后获得结合上下文的 AI 分析。
- **句型分析**：选区优先、当前整句兜底，分析主谓宾、从句、翻译与结构关系。
- **学习管理**：管理主动保存的生词、已掌握词和每日回味数据。
- **多模型支持**：Gemini、ChatGPT、DeepSeek、Qwen、Kimi，可动态获取当前 Key 可用的文本模型。

项目无开发者后端、无账号系统。离线能力不依赖网络；仅当用户主动配置第三方 LLM API Key 并使用 AI 功能时，相关文本才直接发送给所选 Provider。

## 3. V2.0.0 发布说明

- 自动拆长句：打开任何英文网页，复杂长句自动拆成看得懂的块。
- 标注生词：生词用虚线标出，鼠标悬浮查释义，内置离线词典。
- 拆词：点一下按钮手动拆词，根据句子的上下文解释词义；配上 API Key 解锁 AI 分析。
- 句型分析：点一下按钮手动分析难句；配上 API Key 解锁 AI 句式分析。
- 学习管理：自带管理页面追踪生词和学习进度；配上 API Key 解锁 AI 句式分析。

## 4. V2.0.0 关键决策

### 4.1 品牌与视觉

- 产品可见品牌统一为“拆”，Manifest 名称为“拆 — 英文阅读助手”。
- Popup、Options、网页浮层、Tooltip、开关、按钮、选中态和焦点态的旧红色统一改为绿色。
- Chrome 图标使用仓库根目录 `拆的图片.png` 作为唯一源图，生成 16/48/128px 普通态与启用态 RGBA 图标。
- 启用态在绿色主图标右下角增加浅绿色状态点和白色描边，保证小尺寸下仍可辨认。
- 品牌与颜色变更只调整资源、文案和样式，不改变业务事件、存储结构或消息协议。

### 4.2 本地优先与零后端

- 自动扫描、基础拆句、生词过滤、词形还原、音标和释义均优先使用本地逻辑与离线数据。
- LLM 是用户主动配置后的增强能力，不是基础阅读链路的前置条件。
- 不增加自建后端、登录、遥测或云端数据库。

### 4.3 敏感配置

- API Key 只写入 `chrome.storage.local`，不进入 `chrome.storage.sync`、IndexedDB、日志或 Git。
- Gemini 生成与模型目录请求通过 `x-goog-api-key` 请求头传递 Key，不再把 Key 放进 URL 查询参数。
- `chrome.storage.sync` 只保存可同步的非敏感偏好，例如主题、显示模式、词汇档位和 Provider 选择。

### 4.4 离线数据按需加载

- 词典、lemma、词汇等级和音标 JSON 作为扩展静态资源复制到 `dist/data/`。
- Options 和共享词汇模块在实际需要时通过 `chrome.runtime.getURL()` + `fetch()` 加载数据。
- 不再把大体积词典直接打进 Options/Content JavaScript bundle，降低脚本体积和解析成本。

### 4.5 生词与已掌握一致性

- 自动遇到的词只记录 encounter；只有用户点击 `+ 生词` 才写入 `saved_at` 并进入生词列表。
- `vocab` IndexedDB 是词条状态真相源，`chrome.storage.local.knownWords` 是网页标注使用的已掌握快照。
- 标记掌握、移回生词、批量迁移和删除后统一重建 `knownWords`，避免 Options 与网页标注状态不一致。
- `chrome.storage.onChanged` 会刷新管理页内存中的已掌握集合。
- 状态迁移保留词条 ID、释义、音标、次数和上下文；永久删除同时删除关联 `vocab_contexts`。

### 4.6 数据去重与本地日期

- 待分析句先确认是否成功新增，再记录词汇 encounter；重复句不会重复增加 encounter 次数或上下文。
- 每日统计与每日回味使用用户本地自然日，不使用 UTC 日期截断。
- 本轮未修改公共消息结构，未新增 IndexedDB object store，也未升级数据库 schema 版本。

### 4.7 Tooltip 交互

- 单词 Tooltip 保留：单词、音标、发音、释义、拆词、句型分析、`+ 生词`、`掌握了`。
- “拆词”和“句型分析”共享一个浮层并互斥展开，避免同时出现两个长内容区域。
- 句型分析采用“英文选区优先，当前单词所在整句兜底”，社交页面文本会先清洗元数据。
- 展开结果使用页面级缓存与请求序号保护，不写入难句库或 IndexedDB。

## 5. 整体架构

```text
英文网页
  │
  ▼
Content Script（src/content）
  ├─ DOM 扫描与 MutationObserver 增量处理
  ├─ 本地拆句、词汇档位、lemma 与离线释义
  ├─ 分块渲染与手动触发按钮
  ├─ 单词 Tooltip / 拆词 / 句型分析
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker（src/background）
  ├─ 全局、站点和标签页状态协调
  ├─ 拆句、拆词、句型分析消息处理
  ├─ Provider 请求与批处理队列
  ├─ 待分析句与词汇 encounter 写入
  └─ 生词/掌握状态同步
          │
          ├─ chrome.storage.sync：非敏感偏好
          ├─ chrome.storage.local：API Key、knownWords、统计
          ├─ chrome.storage.session：标签页暂停状态
          └─ IndexedDB openen-data：学习与词汇数据

Popup（src/popup）
  ├─ 全局启停、页面暂停、站点开关
  ├─ 少拆 / 适中 / 多拆
  ├─ 详细 / 简洁 / 轻微
  └─ 八档词汇标注

Options（src/options，React）
  ├─ 总览：生词/已掌握统计、迁移、删除、刷新
  ├─ 每日回味：今日生词与今日掌握
  └─ 设置：Provider、动态模型、API Key、外观
```

### 5.1 构建边界

- Background Service Worker 使用 ESM，满足 MV3 `type: module`。
- Content Script、Popup、Options 使用 IIFE，避免 Chrome Content Script ESM 限制。
- `build.mjs` 用 ESBuild 打包代码，并复制 HTML、CSS、图标及 `data/*.json` 到 `dist/`。
- Chrome / Edge 发布包必须以 `manifest.json` 为 ZIP 根目录文件，不能多套一层 `dist/`。

### 5.2 数据存储

IndexedDB `openen-data` 主要 object stores：

- `vocab`：生词与已掌握词。
- `vocab_contexts`：词汇出现语境。
- `sentences`：句子数据。
- `pending_sentences`：待分析句队列。
- `learning_records`：学习记录。
- `patterns` / `pattern_examples`：句式与示例。
- `settings`、`weekly_reports`、`review_items`、`wallpaper_records`：设置与学习辅助数据。

## 6. 已完成部分

### V2.0.0

- 全部运行时品牌由旧名称统一为“拆”，公开项目名升级为 Chai。
- 使用用户提供的绿色“拆”源图重建全部扩展图标。
- Popup、Options、浅色/深色主题、网页浮层和 Tooltip 的红色强调系统全部替换为绿色。
- 增加品牌与主题静态回归测试，阻止旧品牌字符和旧红色色值重新进入运行时文件。
- 修复 Gemini API Key 出现在 URL 的风险，改为请求头传递。
- 离线数据改为扩展静态资源按需加载，避免大词典进入 JS bundle。
- 修复重复待分析句导致词汇 encounter 重复累计的问题。
- 修复 Options、Content Script、IndexedDB 与 `knownWords` 之间的掌握状态不一致。
- 修复 UTC 日期可能把本地午夜后的记录归入前一天的问题。
- 更新 README、隐私政策、架构、设计、测试与交接文档。

### 继承能力

- 自动拆句、三档拆句力度、三档显示方式、八档词汇标注。
- 离线词典、词形还原、音标、中文释义和发音。
- 拆词、句型分析、选区解析、页面缓存和过期响应保护。
- Gemini、ChatGPT、DeepSeek、Qwen、Kimi 动态模型目录。
- 总览、每日回味、批量迁移、永久删除和外观切换。
- 全局、站点、标签页三级状态控制。

## 7. 重要文件修改记录

### 品牌、颜色与图标

- `manifest.json`：品牌名与版本更新为 `2.0.0`。
- `拆的图片.png`：V2 图标源文件。
- `icons/icon*.png`：16/48/128px 普通态和启用态图标。
- `scripts/generate-icons.mjs`：从源图确定性生成图标，不再依赖在线字体。
- `popup.html`、`popup.css`、`src/popup/*`：品牌文案和绿色主题。
- `options.html`、`options.css`、`src/options/components/NavBar.tsx`：管理页品牌和绿色主题。
- `src/content/word-tooltip-view.ts`、`src/content/word-tooltip-styles.ts`：拆词文案和浮层绿色强调色。
- `src/__tests__/brand-theme.test.ts`：品牌与旧红色残留回归测试。

### 运行时资源与性能

- `build.mjs`：把四份离线 JSON 复制到 `dist/data/`。
- `src/shared/extension-data.ts`：统一扩展静态 JSON 加载器。
- `src/shared/vocab.ts`：支持异步初始化词汇等级和 lemma 数据。
- `src/options/word-details.ts`：按需初始化词典、lemma 与音标。
- `src/__tests__/extension-data.test.ts`：资源加载成功和失败路径测试。

### 数据一致性与日期

- `src/shared/mastered-words.ts`：集中处理掌握状态和 `knownWords` 同步。
- `src/options/hooks/useMasteredWords.ts`：监听 storage 变化并同步内存集合。
- `src/options/hooks/useDashboardData.ts`：迁移/删除后同步网页已掌握快照。
- `src/options/hooks/useReviewData.ts`：删除后同步已掌握快照。
- `src/background/save-sentence.ts`：待分析句成功新增后才记录词汇 encounter。
- `src/shared/local-date.ts`：生成本地日历日期键。
- `src/background/index.ts`：接入统一保存、掌握同步和本地日期逻辑。
- `src/__tests__/mastered-words.test.ts`、`save-sentence.test.ts`、`local-date.test.ts`：对应回归测试。

### API Key 安全

- `src/shared/llm-adapter.ts`：Gemini 生成请求使用 `x-goog-api-key`。
- `src/shared/provider-models.ts`：Gemini 模型目录请求使用 `x-goog-api-key`。
- `src/__tests__/llm-adapter.test.ts`、`provider-models.test.ts`：断言 URL 不含 Key、请求头包含 Key。

### 验收与文档

- `tests/acceptance/browser-test.mjs`：覆盖新品牌、绿色主题、Popup、Tooltip、掌握同步和相邻功能。
- `README.md`、`README_EN.md`、`PRIVACY.md`：品牌与公开安装入口。
- `docs/prd.md`、`docs/design.md`、`docs/architecture.md`、`docs/testing.md`：产品、视觉、架构和验收说明。
- `project-context.md`：本文件，作为下一会话的权威交接入口。

## 8. 验证与发布

完整验证门禁：

```bash
npm run typecheck
npm test
npm run build
npm run test:acceptance
git diff --check
```

V2.0.0 验收基线：

- TypeScript 类型检查通过。
- 31 个测试文件、334 项单元测试通过。
- Chrome 真实浏览器验收通过，覆盖 Popup、Options、Tooltip、拆词、句型分析、生词、掌握、删除和主题切换。
- 构建产物无旧品牌字符和旧红色色值。
- `Chai.zip` 完整性检查通过，`manifest.json` 位于 ZIP 根目录。

安装包生成：

```bash
npm run build
cd dist
zip -qrFS /tmp/Chai.zip .
cd ..
unzip -t /tmp/Chai.zip
```

## 9. Git 与发布策略

- 当前开发/发布分支：`main`。
- 当前 Public `origin`：`https://github.com/luqiming19820311/Chai.git`。
- 历史远程保留：`legacy`（V1.0.0）、`legacy-v1.0.3`、`legacy-v1.0.4`。
- V2.0.0 使用大写 Tag `V2.0.0`，Release 附件名固定为 `Chai.zip`。
- 版本号在 `manifest.json`、Tag、Release 标题和本文件中保持一致。
- 不提交 `.env`、API Key、`node_modules`、`dist`、本地 ZIP 或 `_local` 内部文件。

## 10. 下一会话注意事项

- 用户提到的 `project -context.md` 应对应现有规范文件 `project-context.md`，不要创建重复的空格文件名。
- 品牌继续使用“拆”与绿色视觉；不要恢复旧品牌或红色主题。
- 自动 encounter 不能计入主动生词；`saved_at` 是主动保存边界。
- `vocab` 与 `knownWords` 必须同步更新，避免网页标注和管理页状态分叉。
- 每日数据必须使用本地自然日，不能改回 UTC 日期截断。
- API Key 不得放入 URL、同步存储、日志或仓库。
- 离线大 JSON 应保持按需加载，不重新打入 JS bundle。
- Tooltip 的拆词与句型分析必须互斥，选区优先、整句兜底。
- 修改公共 API、数据结构或 IndexedDB schema 前需要先征得用户确认。
- 修改后至少运行类型检查、单元测试、构建和 Chrome 浏览器验收。
