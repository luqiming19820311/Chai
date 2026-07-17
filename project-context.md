# 掰it（bai-it）项目上下文

> 用途：在新会话中快速恢复项目背景、关键决策、完成状态和验证入口。
> 发布版本：**V1.0.3 — 新增句子分析功能、大模型拉取功能**
> Chrome Manifest 版本：`1.0.3`

## 1. 项目定位

掰it 是一个纯本地 Chrome Manifest V3 英文阅读扩展：

- 自动识别英文内容并按逻辑关系拆解长句；
- 使用离线词典为英文词汇提供中文悬浮释义；
- 支持全局、站点和当前标签页三级启停；
- 可选接入 Gemini、ChatGPT、DeepSeek、Qwen、Kimi 做深度分析；
- 无自建后端、无登录，学习记录与敏感配置保存在浏览器本地。

## 2. 当前发布状态

- 发布版本：`V1.0.3`
- 发布说明：`新增 句子分析功能、大模型拉取功能`
- 当前分支：`main`
- GitHub 仓库：`https://github.com/luqiming19820311/bai-it-v1.0.3`（Private）
- GitHub Release：`https://github.com/luqiming19820311/bai-it-v1.0.3/releases/tag/v1.0.3`
- V1.0.3 功能提交：`154007f9a2a127d5a0ababda833615551bbae513`
- 上一版本仓库：`https://github.com/luqiming19820311/bai-it`
- 单元测试：`302/302` 通过
- TypeScript 类型检查：通过
- 生产构建：通过
- Chrome 浏览器验收：通过
- Chrome / Edge 安装包：`bai-it-v1.0.3.zip`
- Firefox 安装包：`bai-it-firefox-v1.0.3.zip`

## 3. 整体架构

```text
英文网页
  │
  ▼
Content Script（src/content）
  ├─ DOM 候选扫描与增量 MutationObserver
  ├─ scan-rules 本地拆句
  ├─ 离线词典、lemma 与分级词汇过滤
  ├─ 分块、词汇标注、富 Tooltip、掰词与句型分析
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker（src/background）
  ├─ 全局 / 站点 / 标签页状态协调
  ├─ 配置持久化与消息广播
  ├─ ChunkBatchQueue 合并 LLM 请求
  ├─ 掰句、掰词、句型分析三条独立 LLM 通道
  ├─ LLM Provider 适配
  └─ IndexedDB 学习数据写入
          │
          ├─ chrome.storage.sync：非敏感用户偏好
          ├─ chrome.storage.local：API Key、已掌握词
          ├─ chrome.storage.session：标签页暂停状态
          └─ IndexedDB：句子、生词、上下文、学习记录

Popup（src/popup）
  ├─ 全局启停、页面暂停、站点开关
  ├─ 少掰 / 适中 / 多掰
  ├─ 详细 / 简洁 / 轻微
  └─ 8 档词汇标注

Options（src/options，React）
  ├─ 总览、每日回味、难句集、设置
  └─ Provider、动态模型目录与 API Key 管理
```

核心调用链：

```text
网页选区 / 当前上下文句
  → sentence-selection 规范化与合法性检查
  → sentence-structure-action 管理缓存、模式和过期响应
  → chrome.runtime: analyzeSentenceStructure
  → Background sentence-structure-handler
  → 当前 Provider LLM
  → 严格 JSON 解析、角色归一化
  → Tooltip 安全渲染结构摘要、成分释义与整句翻译

设置页“测试连接”
  → provider-models 请求官方 /models 接口
  → Provider 专属文本模型过滤
  → 保留仍可用的当前模型，否则选择第一个可用模型
  → 使用选定模型执行真实句子请求
  → 保存模型并显示连接结果
```

## 4. V1.0.3 关键产品决策

### 句型分析

- “句型分析”位于现有单词 Tooltip 顶部，与“掰词”互斥展开，不创建独立页面。
- 有有效英文选区时优先分析选区；无选区时回退当前单词所在完整句。
- 社交网站选区可能混入用户名、时间和多句文本，先定位当前词所在的有效英文句。
- 返回结构固定为 `structure`、`components[]`、`translation`；成分角色使用稳定枚举，不强制补齐不存在的语法成分。
- 每项成分同时展示中文标签、英文原片段和本句中的中文意思。
- 成功结果按规范化句子做当前页面缓存；切换目标后丢弃旧请求响应。
- 所有 LLM 内容按文本安全渲染并转义；无 Key、非法句子和请求失败使用稳定错误提示。
- 本期只做即时分析，不写入难句集，不修改 IndexedDB schema。

### 动态大模型目录

- Gemini、ChatGPT、DeepSeek、Qwen、Kimi 均在“测试连接”时调用各自官方模型目录接口，不依赖静态列表判断最新模型。
- Gemini 依据 `supportedGenerationMethods` 只保留支持 `generateContent` 的模型。
- OpenAI-compatible Provider 按供应商品牌过滤，并排除图片、语音、Embedding、Realtime、Moderation 等专用模型。
- 当前模型仍在返回列表中则保留；已下线时自动选择 Provider 返回的第一个可用文本模型并持久化。
- 模型目录成功后再用选定模型执行真实句子请求，连接成功同时证明目录和生成链路可用。
- 上游错误正文不进入页面和日志；401/403、429、网络错误和无可用模型均转换为明确中文提示。
- API Key 继续只存 `chrome.storage.local`，不会写入同步区或仓库。

### Tooltip 稳定性

- Tooltip 展开后高度变化会触发上下翻转；不能再用瞬时 `mouseleave` 关闭展开态，否则会闪烁消失。
- 仅收起态且没有句型面板时允许延迟自动隐藏；加载、展开、降级和句型面板状态保持稳定。
- 展开态通过“收起”、切换单词或点击外部关闭。

### 掰词讲解

- 生词 Tooltip 保留单词、离线音标、发音、中文释义、添加生词和掌握操作，并新增“掰词”按钮。
- 点击“掰词”在同一个 Tooltip 内展开，不打开新页面；再次点击可收起。
- 讲解以当前句子语境为优先，使用当前配置的 Gemini、ChatGPT、DeepSeek、Qwen 或 Kimi 生成 3–5 句中文短讲解。
- 掰词使用独立 `analyzeWord` 消息和 LLM Prompt，不复用整句分析，避免改变现有掰句队列与缓存行为。
- 无 API Key 时展示离线释义降级；请求失败时展示标准失败提示，不把供应商错误或 API Key 暴露给网页。
- AI 输出按纯文本渲染并进行 HTML 转义；切换单词时用请求序号丢弃过期响应。
- 成功讲解按“标准化单词 + 当前句子”在当前页面内缓存；失败结果不缓存，允许再次展开重试。
- 展开态的“生词”和“掌握了”继续复用原有 IndexedDB 与 `chrome.storage.local` 数据闭环。

### 全局与页面状态

- Popup 电源按钮控制整个扩展，关闭态保留可重新启动的入口。
- 全局开关持久化，重新开启不会重置站点禁用、页面暂停或其他偏好。
- 状态优先级固定为：`global disabled > site disabled > tab paused > active`。
- 已打开标签页通过消息即时同步全局启停和配置变化。

### 三档拆句模式

| 模式 | sensitivity | scanThreshold | chunkGranularity | 行为 |
|---|---:|---|---|---|
| 少掰 | 5 | long | coarse | 只拆长难句 |
| 适中 | 3 | medium | medium | 处理复杂句 |
| 多掰 | 1 | short | fine | 尽量拆分 |

- 词汇标注与拆句结果解耦：句子即使不需要拆分，也必须继续显示词汇翻译。
- 不拆句时使用视觉等价克隆承载词汇标注，不直接破坏 React/Lit 页面节点。
- 少掰和适中仍保留手动掰句按钮；手动拆分后词汇翻译继续存在。

### 八档词汇标注

依次为：

1. 尽量标注（`all`）
2. 初中以上（`junior`）
3. 高中以上（`senior`）
4. 高考以上（`gaokao`）
5. 四级以上（`cet4`）
6. 六级以上（`cet6`）
7. 考研以上（`postgraduate`）
8. 只标进阶（`advanced`）

具体决策：

- 默认选择“尽量标注”，并持久化为 `vocabLevel: "all"`。
- “尽量标注”覆盖所有能获得可靠离线中文释义的英文词。
- 基础词、1–2 字母词、AI/API 等缩写也可标注。
- `team-inspired`、`event-driven` 等连字符词按两侧单词分别判断。
- 词形变化先通过 lemma 还原，再执行等级判断和词典查询。
- 各等级结果保持集合只减不增；无释义、数字和已掌握词始终跳过。
- LLM 深度分析返回的语境化生词不受本地词汇档位影响。

### 离线数据来源

- ECDICT 提供中文释义、考试标签、词频和 exchange 词形信息。
- 教育部高中英语课标词汇用于初中、高中、高考累计等级。
- ECDICT 标签用于 CET4、CET6、考研等级。
- `data/vocab-levels.json` 是构建后的紧凑累计等级索引。
- 词典构建保留高频词、基础词和缩写释义，供“尽量标注”使用。

### 配置与安全

- `chrome.storage.sync` 只保存非敏感偏好。
- API Key 存放在 `chrome.storage.local.llmApiKeys`。
- 旧同步区 API Key 首次读取时迁移到本地，并从同步数据删除。
- IndexedDB schema 未因掰词或 V1.0.3 句型分析功能而修改。
- Background 在分析请求中读取 API Key；Options 仅在用户测试连接和刷新模型目录时使用当前 Key；Content Script 永远不读取 Key。

## 5. 已完成部分

### Popup

- 已按浅色参考图重做布局。
- 已实现开启态、关闭态和两个重新启动入口。
- 已实现少掰、适中、多掰三档映射。
- 已实现三档显示方式和完整 8 档词汇下拉菜单。
- 切换模式或词汇等级后，当前活动页面即时重新扫描。

### Content Script

- 已实现增量 DOM 扫描、动态内容处理和原节点安全恢复。
- 已实现拆句结果与词汇标注渲染。
- 已修复少掰/适中不拆句时词汇翻译消失的问题。
- 已验证多掰 → 少掰 → 适中切换不会重复正文、丢失翻译或改变原文。
- 已保留暂停/恢复、手动拆句、站点禁用和全局启停行为。
- 已实现富 Tooltip：单词、离线音标、发音、中文释义、掌握状态、生词和掌握操作。
- 已实现掰词的收起、加载、展开、离线降级、页面内缓存与异步竞态保护。
- 已验证展开态添加生词不会清空讲解，掌握后会移除当前页面全部同词标注。
- 已实现句型分析按钮、选区优先与当前句回退、社交文本提取、加载/成功/失败视图和页面缓存。
- 已实现“掰词 / 句型分析”互斥切换，并修复展开重新定位导致的 Tooltip 闪烁消失。

### 词汇系统

- 已生成 8 档累计等级索引。
- 已扩展离线词典，支持高频词、基础词、短词和缩写。
- 已修复 `uses` 等词形被错误缩写义覆盖的问题。
- 截图回归段落验证结果：43 处标记、39 个唯一可释义词；无释义品牌名不生成空标注。
- 已生成 `data/word-phonetics.json`，词形优先使用自身音标，缺失时回退 lemma 音标。

### Background 与数据

- 已实现 `globalEnabled`、`vocabLevel` 的默认值、归一化、存储与同步。
- 已实现全局关闭对所有标签页即时生效。
- 已修复站点禁用再启用后遗留 paused 状态的问题。
- 保留现有 LLM、学习记录、已掌握词和 IndexedDB 数据闭环。
- 已新增独立掰词分析处理器，并把无 Key、成功和请求失败统一为稳定响应类型。
- 已新增 Tooltip 中直接添加生词和标记掌握的 Background 消息处理。
- 已新增独立句型分析处理器与稳定 `SentenceStructureResponse`。
- 未修改公共数据库结构，句型分析结果不自动写入难句集。

### Options 与 Provider

- 已实现五家 Provider 官方模型目录拉取、文本模型筛选、去重和安全错误映射。
- 已实现旧模型不可用时自动切换、模型数量提示和真实调用验证。
- 动态模型列表只反映当前 API Key 实际有权限使用的模型。

## 6. 重要文件修改记录

### UI 与配置

- `popup.html`：Popup 开启态、关闭态、三档模式、显示方式和词汇下拉结构。
- `popup.css`：浅色布局、分段控件、开关和关闭态视觉样式。
- `src/popup/index.ts`：Popup 初始化、全局/站点/页面开关和配置更新。
- `src/popup/model.ts`：三档拆句映射、显示模式和 8 档词汇选项。
- `src/shared/types.ts`：新增掰词、添加生词、标记掌握消息及 `WordAnalysisResponse` 类型。
- `src/options/tabs/Settings.tsx`：连接时刷新模型目录、自动选择可用模型并完成真实调用验证。
- `src/shared/provider-models.ts`：五家 Provider 模型列表 URL、响应解析、文本模型过滤和错误归一化。

### 词汇与 Content Script

- `src/shared/vocab.ts`：分级过滤、短词/缩写、连字符、lemma 和离线释义查询。
- `src/content/index.ts`：配置变化重扫、全局状态同步、不拆句时的词汇专用克隆。
- `src/content/word-tooltip.ts`：Tooltip 状态控制、语境提取、缓存、竞态保护、发音、生词和掌握交互。
- `src/content/word-tooltip-view.ts`：收起、加载、成功和降级视图，以及展开态隐藏策略。
- `src/content/word-tooltip-styles.ts`：富 Tooltip 与展开讲解卡片样式。
- `src/content/sentence-selection.ts`：英文选区规范化、完整句提取和合法性判断。
- `src/content/sentence-structure-action.ts`：句型分析模式、缓存、消息请求和过期响应管理。
- `src/content/sentence-structure-view.ts`：句子结构、语法成分与翻译的安全视图生成。
- `src/shared/sentence-structure-analysis.ts`：句型分析 Prompt、严格 JSON schema 与 Provider 响应解析。
- `src/background/sentence-structure-handler.ts`：配置解析、无 Key 与失败结果标准化。
- `src/shared/word-analysis.ts`：掰词 Prompt、Gemini/OpenAI-compatible 请求和响应解析。
- `src/background/word-analysis-handler.ts`：API Key 检查、Provider 解析和标准化结果。
- `scripts/build-dict-from-ecdict.mjs`：保留基础/高频/缩写释义并清理歧义词形。
- `scripts/build-vocab-levels.py`：从课标与 ECDICT 生成累计等级索引。
- `data/dict-ecdict.json`：扩展后的离线中文词典。
- `data/lemma-map.json`：词形到原形的映射。
- `data/vocab-levels.json`：8 档词汇等级索引。
- `data/word-phonetics.json`：离线音标索引。
- `docs/vocabulary-levels.md`：词汇等级来源与生成说明。

### Background、构建与测试

- `src/background/index.ts`：全局开关、配置消息、掰词/生词/掌握消息与标签页同步。
- `src/background/tab-state.ts`：状态优先级和站点重新启用逻辑。
- `build.mjs`：复制 Popup CSS 等静态产物。
- `src/__tests__/vocab.test.ts`：分级递减、真实词典和截图段落回归。
- `src/__tests__/popup-model.test.ts`：三档模式与 8 档菜单测试。
- `src/__tests__/config-storage.test.ts`：全局开关与词汇等级默认值测试。
- `src/__tests__/tab-state.test.ts`：站点重新启用状态测试。
- `tests/acceptance/browser-test.mjs`：Chrome 三档切换、悬浮翻译、全局启停与安全存储验收。
- `src/__tests__/word-analysis.test.ts`：掰词 Prompt、两类 Provider 响应、空响应和错误解析测试。
- `src/__tests__/word-analysis-handler.test.ts`：无 Key、成功和标准失败响应测试。
- `src/__tests__/word-tooltip-view.test.ts`：Tooltip 四状态、HTML 转义、缓存键和竞态判断测试。
- `src/__tests__/sentence-selection.test.ts`：选区优先、当前句回退、社交文本和非法句子测试。
- `src/__tests__/sentence-structure-analysis.test.ts`：Prompt、JSON fence、角色归一化和非法响应测试。
- `src/__tests__/sentence-structure-handler.test.ts`：句型分析无 Key、成功和供应商异常测试。
- `src/__tests__/sentence-structure-view.test.ts`：结构视图、错误态和 HTML 转义测试。
- `src/__tests__/provider-models.test.ts`：五家目录 URL、模型过滤、去重、选择和错误安全测试。
- `design-qa.md`：富 Tooltip 的浏览器视觉质检记录。

## 7. 验证基线

```bash
npm run typecheck
npm test
npm run build
npm run test:acceptance
```

当前基线：

- `npm run typecheck`：通过
- `npm test`：21 个测试文件、302 项测试全部通过
- `npm run build`：通过
- `npm run test:acceptance`：真实 Chrome 验收通过

浏览器验收覆盖：

- 多掰、少掰、适中真实切换；
- 三档均保留有效词汇释义；
- 少掰/适中只有一份正文，不增加拆行并完整保留原文；
- 少掰手动拆句后翻译仍存在；
- 词汇悬浮、MutationObserver、暂停/恢复、站点开关、全局启停；
- 掰词按钮、同浮窗展开、无 Key 降级、切词竞态、再次收起；
- 展开态添加生词、掌握移除同词标注、发音与控制台无错误；
- Popup 8 档菜单和 Options 页面；
- API Key 不进入同步存储。
- 选区句型分析、无选区回退、社交文本提取与两种分析模式互斥；
- Tooltip 展开重新定位后保持稳定，不闪烁消失；
- DeepSeek 官方目录响应模拟、动态模型下拉与旧模型自动切换。

## 8. 构建与发布

```bash
npm install
npm run release
```

`npm run release` 会执行类型检查、单元测试、构建并生成：

- `bai-it-v1.0.3.zip`：Chrome / Edge
- `bai-it-firefox-v1.0.3.zip`：Firefox

GitHub Release：

- Tag：`v1.0.3`
- Title：`V1.0.3 新增句子分析功能、大模型拉取功能`
- Notes：`新增 句子分析功能、大模型拉取功能`

## 9. 新会话启动顺序

1. 读取 `AGENTS.md` 和本文件。
2. 运行 `git status -sb`，确认是否有未提交修改。
3. 运行 `npm run typecheck`、`npm test`、`npm run build`。
4. 涉及 Popup、Content Script、存储或消息流时，再运行 `npm run test:acceptance`。
5. 不提交 `.env`、API Key、用户浏览数据、`node_modules/` 或 `dist/`。
6. 发布前确保 `manifest.json`、Tag、Release 标题和安装包版本一致。

## 10. 后续注意事项

- 商店上传仍需在 Chrome Web Store、Edge Add-ons 和 Firefox AMO 后台手动完成。
- 原始 ECDICT CSV 和教育部课标 PDF 不进入仓库，只提交生成后的紧凑 JSON。
- README 中如继续扩展功能，应同步更新词典规模、Popup 操作说明和商店状态。
- 新增词汇等级时必须保持等级集合只减不增，并补充真实浏览器切换验收。
