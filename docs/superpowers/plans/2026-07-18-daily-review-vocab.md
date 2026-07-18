# Daily Review Vocabulary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 仅在每日回味中展示今天主动加入的生词和今天掌握的词，并支持跨栏永久删除。

**Architecture:** 新增纯函数模块按本地自然日和当前状态分组 `VocabRecord`；`useReviewData` 只负责读取词表和调用现有原子删除；`DailyReview` 管理两栏布局与选择。其他页面不接入新接口。

**Tech Stack:** TypeScript、React、IndexedDB、Vitest、Puppeteer

## Global Constraints

- 只修改每日回味相关组件、hook、样式、示例数据和验收测试。
- 不修改数据库 schema、总览、设置、Popup 或 Content Script 交互。
- 删除必须永久删除词条及其关联语境。
- 今天加入后又掌握的词只显示在已掌握栏。
- 生产代码修改前先运行对应失败测试。

---

### Task 1: 今日词汇分组

**Files:**
- Create: `src/options/daily-review-vocab.ts`
- Create: `src/__tests__/daily-review-vocab.test.ts`

**Interfaces:**
- Produces: `groupDailyReviewVocab(records: VocabRecord[], now?: number): { newWords: VocabRecord[]; masteredWords: VocabRecord[] }`

- [x] **Step 1: 写失败测试**

覆盖今天主动保存、自动遇见排除、今天掌握、同日保存后掌握只进右栏、昨天记录排除和本地午夜边界。

- [x] **Step 2: 验证 RED**

Run: `npm test -- src/__tests__/daily-review-vocab.test.ts`
Expected: FAIL，模块尚不存在。

- [x] **Step 3: 最小实现**

计算传入时间所在本地自然日的 `[start, end)`，按当前状态和 `saved_at/mastered_at` 分组，并按对应时间倒序排列。

- [x] **Step 4: 验证 GREEN**

Run: `npm test -- src/__tests__/daily-review-vocab.test.ts`
Expected: PASS。

### Task 2: 每日回味布局与永久删除

**Files:**
- Modify: `src/options/hooks/useReviewData.ts`
- Modify: `src/options/tabs/DailyReview.tsx`
- Modify: `src/options/exampleData.ts`
- Modify: `options.css`
- Modify: `tests/acceptance/browser-test.mjs`

**Interfaces:**
- Consumes: `groupDailyReviewVocab`、`deleteVocabRecords`、`fillMissingWordDetails`
- Produces: hook actions `deleteVocab(ids: string[]): Promise<boolean>` 与两栏数据 `newWords/masteredWords`

- [x] **Step 1: 写失败验收**

种入今天的 method/whenever 生词和 unique/control 已掌握词；断言左右栏各 2 条、音标释义存在、可跨栏选择 whenever/control 并永久删除，剩余两栏各 1 条。

- [x] **Step 2: 验证 RED**

Run: `npm run test:acceptance`
Expected: FAIL，旧页面没有 `.daily-review-columns` 或 `.daily-review-delete`。

- [x] **Step 3: 最小实现**

hook 改为直接读取 `vocab`，补齐详情后分组；删除成功后重读。页面渲染两栏、可选择词卡和单一删除按钮；示例模式禁用删除。

- [x] **Step 4: 聚焦验证**

Run: `npm run typecheck && npm test -- src/__tests__/daily-review-vocab.test.ts src/__tests__/db.test.ts && npm run build`
Expected: 全部退出码为 0。

- [x] **Step 5: 完整验证**

Run: `npm test && npm run test:acceptance`
Expected: 全部单测和浏览器验收通过，控制台无错误。

- [x] **Step 6: 重新打包**

Run: `npm run release`
Expected: 生成 Chrome 与 Firefox 1.0.3 ZIP，并复制到用户指定安装目录后通过 `unzip -t`。
