# Dashboard Vocabulary Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为总览词表增加双向状态迁移、手动刷新，并用离线词典修复历史已掌握词缺少音标和释义的问题。

**Architecture:** 独立的 `word-details` 模块负责纯函数式离线查询和字段合并；数据库层负责批量状态迁移；Dashboard hook 负责加载、补全、刷新和状态操作；Dashboard 组件只管理选择与按钮状态。所有数据写入继续使用现有 IndexedDB schema。

**Tech Stack:** TypeScript、React、IndexedDB、Vitest、Puppeteer、esbuild

## Global Constraints

- 不修改 IndexedDB schema 和公共消息结构。
- 不调用 AI，不猜测离线词典不存在的内容。
- 状态迁移保留原记录 ID、语境、遇见次数、首次遇见时间、音标和释义。
- 生产代码修改前先运行对应失败测试。
- 不覆盖工作区中与本功能无关的已有改动。

---

### Task 1: 离线词汇详情补全

**Files:**
- Create: `src/options/word-details.ts`
- Create: `src/__tests__/word-details.test.ts`

**Interfaces:**
- Consumes: `data/dict-ecdict.json`、`data/word-phonetics.json`、`data/lemma-map.json`
- Produces: `lookupWordDetails(word: string): { phonetic?: string; definition?: string }`、`fillMissingWordDetails(record: VocabRecord): VocabRecord`

- [x] **Step 1: 写失败测试**

测试 `break` 可得到 `breik` 和中文词义，`happening` 可从原形候选得到释义，已有字段不会被离线结果覆盖，未知词保持缺失。

- [x] **Step 2: 验证 RED**

Run: `npm test -- src/__tests__/word-details.test.ts`
Expected: FAIL，模块尚不存在。

- [x] **Step 3: 最小实现**

基于小写原词、lemma 映射和 `getStemCandidates()` 按顺序查找音标与词义；合并时只填充空字段。

- [x] **Step 4: 验证 GREEN**

Run: `npm test -- src/__tests__/word-details.test.ts`
Expected: PASS。

### Task 2: 批量状态迁移

**Files:**
- Modify: `src/shared/db.ts`
- Test: `src/__tests__/db.test.ts`

**Interfaces:**
- Produces: `moveVocabRecords(db: IDBDatabase, ids: string[], target: "new" | "mastered"): Promise<void>`

- [x] **Step 1: 写失败测试**

测试批量移到已掌握会设置 `mastered_at`；移回生词会清除 `mastered_at` 并补上 `saved_at`；两次操作均保留词义、音标、计数和语境。

- [x] **Step 2: 验证 RED**

Run: `npm test -- src/__tests__/db.test.ts`
Expected: FAIL，`moveVocabRecords` 尚未导出。

- [x] **Step 3: 最小实现**

在单个 `vocab` readwrite 事务中读取并更新所选记录，去重 ID，忽略不存在记录。

- [x] **Step 4: 验证 GREEN**

Run: `npm test -- src/__tests__/db.test.ts`
Expected: PASS。

### Task 3: Dashboard 刷新、补全与双向操作

**Files:**
- Modify: `src/options/hooks/useDashboardData.ts`
- Modify: `src/options/tabs/Dashboard.tsx`
- Modify: `src/options/components/VocabPill.tsx`
- Modify: `src/options/exampleData.ts`
- Modify: `options.css`
- Test: `src/__tests__/dashboard-vocab.test.ts`
- Test: `tests/acceptance/browser-test.mjs`

**Interfaces:**
- Consumes: `fillMissingWordDetails`、`moveVocabRecords`
- Produces: hook actions `refresh(): Promise<boolean>`、`moveVocab(ids, target): Promise<boolean>`；`VocabPill` 展示 `phonetic`

- [x] **Step 1: 写失败测试**

Dashboard 纯逻辑测试验证补全后的摘要保留状态和排序；浏览器验收验证生词到已掌握、已掌握到生词、外部新增后刷新、历史词音标与释义。

- [x] **Step 2: 验证 RED**

Run: `npm test -- src/__tests__/dashboard-vocab.test.ts`
Expected: FAIL，补全摘要接口尚不存在；验收在旧构建中找不到新按钮。

- [x] **Step 3: 最小实现**

hook 统一用 `load()` 重读数据库、补齐并持久化缺失字段；操作成功后调用 `load()`。组件按当前面板显示“掌握”或“生词”，底部显示“刷新”，操作成功后清空选择。词卡增加音标行并继续显示完整释义。

- [x] **Step 4: 聚焦验证**

Run: `npm run typecheck && npm test -- src/__tests__/word-details.test.ts src/__tests__/dashboard-vocab.test.ts src/__tests__/db.test.ts && npm run build`
Expected: 全部退出码为 0。

- [x] **Step 5: 浏览器验收**

Run: `npm run test:acceptance`
Expected: 生词与已掌握双向迁移、刷新、词汇详情断言全部通过，控制台无错误。

- [x] **Step 6: 完整验证**

Run: `npm run typecheck && npm test && npm run build`
Expected: 全部退出码为 0。
