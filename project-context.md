# 掰it（bai-it）项目上下文

> 用途：供下一次 Codex 会话直接加载，快速恢复项目状态、关键决策、架构、文件入口和发布流程。
> 当前版本：**V1.0.4**
> Chrome Manifest 版本：`1.0.4`
> 发布主题：外观系统、生词与已掌握逻辑重构、每日回味重设计

## 1. 新会话快速入口

项目目录：

```text
/Users/luqiming/Downloads/work/codex/baitr/bai-it-0.2.5
```

接手后先执行：

```bash
cd /Users/luqiming/Downloads/work/codex/baitr/bai-it-0.2.5
git status -sb
git log --oneline --decorate -8
npm run typecheck
npm test
npm run build
npm run test:acceptance
```

V1.0.4 当前发布状态：

- 状态：已发布；
- GitHub 私有仓库：`https://github.com/luqiming19820311/bai-it-v1.0.4`
- Release：`https://github.com/luqiming19820311/bai-it-v1.0.4/releases/tag/v1.0.4`
- 功能提交：`2dc85ca`（`feat: V1.0.4 更新外观与词汇管理体验`）
- Tag：`v1.0.4`，指向功能提交 `2dc85ca`；
- Chrome / Edge：`bai-it-v1.0.4.zip`
- Firefox：`bai-it-firefox-v1.0.4.zip`
- Firefox 源码：`bai-it-source-v1.0.4.zip`

## 2. 项目定位

掰it 是纯本地 Chrome Manifest V3 英文阅读扩展：

- 自动识别网页英文内容，按逻辑关系拆解长句；
- 使用离线词典提供音标和中文悬浮释义；
- 支持把单词主动加入生词、标记掌握、回看和管理；
- 可选接入 Gemini、ChatGPT、DeepSeek、Qwen、Kimi 做掰句、掰词和句型分析；
- 无自建后端、无登录；学习数据与密钥留在浏览器本地。

## 3. V1.0.4 发布说明

1. 新增外观：跟随系统、浅色、深色；
2. 生词与已掌握逻辑全部更新；
3. 每日回味重新设计。

补充收尾：网页单词 Tooltip 已移除无实际操作意义的独立圆形勾选状态图标，发音、掰词、句型分析、生词和掌握功能保持不变。

## 4. V1.0.4 关键产品与技术决策

### 4.1 全局外观

- 外观只有 `system`、`light`、`dark` 三种偏好，默认 `system`。
- 偏好写入 `chrome.storage.sync.appearance`，在同一账号的浏览器间同步。
- `system` 通过 `prefers-color-scheme` 实时解析；系统主题变化时，无需刷新即可切换。
- Options、Popup 和网页 Content Script 共用 `src/shared/appearance.ts`，不各自维护主题判断。
- 页面统一写入 `document.documentElement.dataset.baiTheme`；网页层不修改宿主页面的 `color-scheme`。
- 主题只改变颜色变量和视觉表现，不改变业务状态、数据结构或操作流程。

### 4.2 生词的真实来源

- 自动扫描网页遇到的词不等于用户生词，只记录 encounter，不设置 `saved_at`。
- 用户点击 `+ 生词` 时走 `saveVocabWord`，写入 `saved_at`；总览生词和每日回味只认明确保存记录。
- 已掌握词仍保留在同一 `vocab` store，通过 `status: "mastered"` 区分。
- 历史词条缺少音标或释义时，由离线词典、lemma 和 stem 候选补全，并回写记录。

### 4.3 生词与已掌握双向迁移

- 总览只保留“生词”和“已掌握”两张统计卡，点击卡片展开对应词表。
- 生词栏选中词后点“掌握”，批量迁移到已掌握，并写入 `mastered_at`。
- 已掌握栏选中词后点“生词”，批量迁回生词，保留原始保存时间，清除 `mastered_at`。
- 迁移保留词条 ID、释义、音标、遭遇次数和关联语境，不创建重复记录。
- 删除是永久删除：同一 IndexedDB 事务删除词条及所有 `vocab_contexts` 关联语境。
- 总览数据是当前快照；外部新增词后由用户点击“刷新”重新读取并更新数量，避免界面无提示跳动。

### 4.4 每日回味

- 每日回味不再展示断句练习、周统计或泛化的“今天遇到过的词”。
- 左栏只显示“今天主动加入的生词”：`saved_at` 位于本地当天且状态不是 mastered。
- 右栏只显示“今天标记掌握的词”：`mastered_at` 位于本地当天且状态为 mastered。
- 两栏卡片均显示单词、音标和中文释义，支持跨栏多选。
- 页面中的删除按钮永久删除选中的生词或已掌握词及关联语境。
- 日期范围按用户本地时区的当天零点到次日零点计算。

### 4.5 Tooltip 收尾

- 移除独立圆形勾选状态图标以及对应视图参数、CSS 和 Web Accessible Resource 声明。
- 不删除“掌握了”操作按钮；掌握后仍持久化并移除当前页同词标注。
- 保留单词、音标、发音、中文释义、掰词、句型分析和 `+ 生词`。

### 4.6 数据与安全边界

- `chrome.storage.sync`：非敏感偏好，包括外观、显示、词汇档位和 Provider 选择。
- `chrome.storage.local`：API Key 与已掌握词集合。
- `chrome.storage.session`：标签页暂停状态。
- IndexedDB `openen-data`：词汇、词汇语境、句子、待分析句和学习记录。
- V1.0.4 只给现有 `VocabRecord` 增加可选字段 `saved_at`，未新增 object store、未升级数据库版本。
- API Key 不进入同步区、Content Script、日志或 Git。

## 5. 整体架构

```text
英文网页
  │
  ▼
Content Script (src/content)
  ├─ DOM 扫描 + MutationObserver 增量处理
  ├─ 本地拆句规则、词典、lemma、词汇档位
  ├─ 富 Tooltip：音标、释义、发音、生词、掌握、掰词、句型分析
  ├─ 共享外观绑定，仅给扩展元素应用主题变量
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker (src/background)
  ├─ 全局 / 站点 / 标签页状态协调
  ├─ 掰句、掰词、句型分析消息处理
  ├─ Provider 适配与批处理队列
  └─ IndexedDB 词汇、语境与学习数据写入
          │
          ├─ chrome.storage.sync：非敏感偏好
          ├─ chrome.storage.local：API Key、已掌握集合
          ├─ chrome.storage.session：标签页状态
          └─ IndexedDB：vocab、vocab_contexts、sentences 等

Popup (src/popup)
  ├─ 全局启停、页面暂停、站点开关
  ├─ 少掰 / 适中 / 多掰
  ├─ 详细 / 简洁 / 轻微
  ├─ 8 档词汇标注
  └─ 共享外观绑定

Options (src/options, React)
  ├─ 总览：统计、词表、迁移、删除、刷新
  ├─ 每日回味：今日生词 / 今日掌握、永久删除
  └─ 设置：Provider、动态模型、API Key、外观
```

词汇数据链路：

```text
网页自动扫描
  → recordVocabEncounter
  → 记录 encounter，不设置 saved_at

用户点击 + 生词
  → addToVocab message
  → Background saveVocabWord
  → 设置 saved_at
  → 总览“生词”与每日回味“今日生词”可见

用户点击掌握 / 总览批量掌握
  → status = mastered
  → mastered_at = now
  → 总览“已掌握”与每日回味“今日掌握”可见
```

## 6. 已完成部分

### V1.0.4

- Options、Popup、网页浮层支持跟随系统、浅色、深色并实时同步。
- 设置页增加外观选择器，主题颜色集中为 CSS 变量。
- 总览聚焦生词和已掌握统计，支持展开词表。
- 生词和已掌握支持多选、双向迁移、批量永久删除。
- 新增显式刷新，外部增加单词后可更新总数和列表。
- 生词统计只包含用户主动加入的词，不再混入自动扫描记录。
- 历史词条自动补全音标、词性、中文释义。
- 每日回味改为今日生词/今日掌握双栏布局，并支持跨栏永久删除。
- Tooltip 独立圆形状态图标已去除，其他功能不变。

### V1.0.3 及以前仍保留

- 三档拆句模式、三档显示方式和八档词汇标注。
- 富 Tooltip、离线音标/释义、语音播放、掰词与句型分析。
- 句型分析选区优先、当前句回退、社交文本清洗、页面缓存与过期响应保护。
- Gemini、ChatGPT、DeepSeek、Qwen、Kimi 动态模型目录和真实连接测试。
- 全局、站点、标签页三级状态控制。

## 7. V1.0.4 重要文件修改记录

### 外观系统

- `src/shared/appearance.ts`：主题偏好规范化、系统主题解析、存储监听与 DOM 绑定。
- `src/options/hooks/useAppearance.ts`：React 外观状态与异步绑定生命周期。
- `src/options/components/AppearanceSettings.tsx`：三档外观设置控件。
- `src/options/tabs/Settings.tsx`：设置页接入外观控件。
- `src/popup/index.ts`、`src/content/index.ts`：Popup 与网页浮层接入共享主题。
- `options.css`、`popup.css`、`src/content/styles.ts`、`src/content/word-tooltip-styles.ts`：浅色/深色变量和组件视觉。

### 生词与已掌握

- `src/shared/types.ts`：`VocabRecord.saved_at?: number`。
- `src/shared/db.ts`：`saveVocabWord`、`deleteVocabRecords`、`moveVocabRecords`。
- `src/background/index.ts`：`addToVocab` 改为明确保存生词。
- `src/options/dashboard-vocab.ts`：总览可见词过滤、统计和排序。
- `src/options/word-details.ts`：离线音标与释义补全。
- `src/options/hooks/useDashboardData.ts`：加载、补全、迁移、删除、刷新。
- `src/options/tabs/Dashboard.tsx`：双统计卡、词表、多选操作和刷新 UI。
- `src/options/components/VocabPill.tsx`：可选择词卡与音标展示。

### 每日回味

- `src/options/daily-review-vocab.ts`：按本地当天分组主动生词与掌握词。
- `src/options/hooks/useReviewData.ts`：加载、详情补全和永久删除。
- `src/options/tabs/DailyReview.tsx`：双栏布局、多选与跨栏删除。
- `src/options/App.tsx`、`src/options/components/NavBar.tsx`：Options 精简为总览、每日回味、设置。

### Tooltip 与测试

- `src/content/word-tooltip-view.ts`、`src/content/word-tooltip.ts`：移除圆形状态图标数据和 HTML。
- `src/content/word-tooltip-styles.ts`：移除状态图标 CSS。
- `manifest.json`：不再把 `icons/check.svg` 暴露给网页。
- `src/__tests__/appearance*.test.ts`：外观默认值、解析、同步与监听。
- `src/__tests__/dashboard-vocab.test.ts`、`daily-review-vocab.test.ts`、`word-details.test.ts`：新词表逻辑测试。
- `src/__tests__/db.test.ts`：显式保存、迁移、永久删除与关联语境测试。
- `src/__tests__/word-tooltip-view.test.ts`：状态图标不得渲染的回归断言。
- `tests/acceptance/browser-test.mjs`：主题、总览、每日回味和 Tooltip 真实浏览器验收。

## 8. 验证与发布

标准验证：

```bash
npm run typecheck
npm test
npm run build
npm run test:acceptance
npm run release
```

发布包完整性：

```bash
unzip -t bai-it-v1.0.4.zip
unzip -t bai-it-firefox-v1.0.4.zip
unzip -t bai-it-source-v1.0.4.zip
```

V1.0.4 发布验收结果：

- TypeScript 类型检查通过；
- 26 个测试文件、325 项单元测试通过；
- Chrome 真实浏览器验收通过；
- Chrome / Edge、Firefox、Firefox 源码包完整性通过。

## 9. Git 与发布策略

- 当前开发分支：`main`，跟踪新仓库的 `origin/main`。
- V1.0.0 远程保留为 `legacy`，V1.0.3 远程保留为 `legacy-v1.0.3`，V1.0.4 新私有仓库使用 `origin`。
- 版本在 `manifest.json`、tag、Release 标题、发布附件和本文件中保持一致。
- 功能提交建议：`feat: V1.0.4 更新外观与词汇管理体验`。
- 文档状态回填建议：`docs: 更新 V1.0.4 发布上下文`。
- Tag：`v1.0.4`。
- 不提交 `.env`、API Key、`node_modules`、`dist`、内部 `_local` 文件和版本化 ZIP。

## 10. 下一会话注意事项

- 不要把自动 encounter 重新计入生词；`saved_at` 是主动加入的边界。
- 每日回味必须使用本地自然日，不要改为 UTC 日历日。
- 永久删除必须同时删除 `vocab` 和关联的 `vocab_contexts`。
- 迁移状态时保留词条 ID 和上下文，避免 delete + recreate。
- 外观逻辑统一走 `bindAppearance`，不要在三个界面重复实现。
- Tooltip 不应恢复独立圆形勾选图标；掌握状态通过操作和数据结果表达。
- 修改词汇数据行为后，至少跑 DB 单测、Options 逻辑测试和浏览器验收。
