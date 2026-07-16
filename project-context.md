# 掰it（bai-it）项目上下文

> 用途：在新会话中快速恢复项目背景、关键决策、完成状态和验证入口。
> 发布版本：**V1.0.1 — 新增标注词汇选项**
> Chrome Manifest 版本：`1.0.1`

## 1. 项目定位

掰it 是一个纯本地 Chrome Manifest V3 英文阅读扩展：

- 自动识别英文内容并按逻辑关系拆解长句；
- 使用离线词典为英文词汇提供中文悬浮释义；
- 支持全局、站点和当前标签页三级启停；
- 可选接入 Gemini、ChatGPT、DeepSeek、Qwen、Kimi 做深度分析；
- 无自建后端、无登录，学习记录与敏感配置保存在浏览器本地。

## 2. 当前发布状态

- 发布版本：`V1.0.1`
- 发布说明：`新增标注词汇选项`
- 当前分支：`main`
- GitHub 仓库：`https://github.com/luqiming19820311/bai-it`
- 单元测试：`248/248` 通过
- TypeScript 类型检查：通过
- 生产构建：通过
- Chrome 浏览器验收：通过
- Chrome / Edge 安装包：`bai-it-v1.0.1.zip`
- Firefox 安装包：`bai-it-firefox-v1.0.1.zip`

## 3. 整体架构

```text
英文网页
  │
  ▼
Content Script（src/content）
  ├─ DOM 候选扫描与增量 MutationObserver
  ├─ scan-rules 本地拆句
  ├─ 离线词典、lemma 与分级词汇过滤
  ├─ 分块、词汇标注、悬浮释义与手动触发
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker（src/background）
  ├─ 全局 / 站点 / 标签页状态协调
  ├─ 配置持久化与消息广播
  ├─ ChunkBatchQueue 合并 LLM 请求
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
  └─ Provider、模型与 API Key 管理
```

## 4. V1.0.1 关键产品决策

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
- IndexedDB schema 未因 V1.0.1 词汇功能而修改。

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

### 词汇系统

- 已生成 8 档累计等级索引。
- 已扩展离线词典，支持高频词、基础词、短词和缩写。
- 已修复 `uses` 等词形被错误缩写义覆盖的问题。
- 截图回归段落验证结果：43 处标记、39 个唯一可释义词；无释义品牌名不生成空标注。

### Background 与数据

- 已实现 `globalEnabled`、`vocabLevel` 的默认值、归一化、存储与同步。
- 已实现全局关闭对所有标签页即时生效。
- 已修复站点禁用再启用后遗留 paused 状态的问题。
- 保留现有 LLM、学习记录、已掌握词和 IndexedDB 数据闭环。

## 6. 重要文件修改记录

### UI 与配置

- `popup.html`：Popup 开启态、关闭态、三档模式、显示方式和词汇下拉结构。
- `popup.css`：浅色布局、分段控件、开关和关闭态视觉样式。
- `src/popup/index.ts`：Popup 初始化、全局/站点/页面开关和配置更新。
- `src/popup/model.ts`：三档拆句映射、显示模式和 8 档词汇选项。
- `src/shared/types.ts`：新增 `globalEnabled`、`VocabLevel`、`vocabLevel` 及默认配置。

### 词汇与 Content Script

- `src/shared/vocab.ts`：分级过滤、短词/缩写、连字符、lemma 和离线释义查询。
- `src/content/index.ts`：配置变化重扫、全局状态同步、不拆句时的词汇专用克隆。
- `scripts/build-dict-from-ecdict.mjs`：保留基础/高频/缩写释义并清理歧义词形。
- `scripts/build-vocab-levels.py`：从课标与 ECDICT 生成累计等级索引。
- `data/dict-ecdict.json`：扩展后的离线中文词典。
- `data/lemma-map.json`：词形到原形的映射。
- `data/vocab-levels.json`：8 档词汇等级索引。
- `docs/vocabulary-levels.md`：词汇等级来源与生成说明。

### Background、构建与测试

- `src/background/index.ts`：全局开关、配置消息与标签页同步。
- `src/background/tab-state.ts`：状态优先级和站点重新启用逻辑。
- `build.mjs`：复制 Popup CSS 等静态产物。
- `src/__tests__/vocab.test.ts`：分级递减、真实词典和截图段落回归。
- `src/__tests__/popup-model.test.ts`：三档模式与 8 档菜单测试。
- `src/__tests__/config-storage.test.ts`：全局开关与词汇等级默认值测试。
- `src/__tests__/tab-state.test.ts`：站点重新启用状态测试。
- `tests/acceptance/browser-test.mjs`：Chrome 三档切换、悬浮翻译、全局启停与安全存储验收。

## 7. 验证基线

```bash
npm run typecheck
npm test
npm run build
npm run test:acceptance
```

当前基线：

- `npm run typecheck`：通过
- `npm test`：13 个测试文件、248 项测试全部通过
- `npm run build`：通过
- `npm run test:acceptance`：真实 Chrome 验收通过

浏览器验收覆盖：

- 多掰、少掰、适中真实切换；
- 三档均保留有效词汇释义；
- 少掰/适中只有一份正文，不增加拆行并完整保留原文；
- 少掰手动拆句后翻译仍存在；
- 词汇悬浮、MutationObserver、暂停/恢复、站点开关、全局启停；
- Popup 8 档菜单和 Options 页面；
- API Key 不进入同步存储。

## 8. 构建与发布

```bash
npm install
npm run release
```

`npm run release` 会执行类型检查、单元测试、构建并生成：

- `bai-it-v1.0.1.zip`：Chrome / Edge
- `bai-it-firefox-v1.0.1.zip`：Firefox

GitHub Release：

- Tag：`v1.0.1`
- Title：`V1.0.1 新增标注词汇选项`
- Notes：`新增标注词汇选项`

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
