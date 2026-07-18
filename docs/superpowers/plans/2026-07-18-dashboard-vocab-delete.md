# Dashboard Vocabulary Delete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在总览页为生词和已掌握列表增加多选删除，并同步刷新持久化数据与统计。

**Architecture:** 数据层提供原子批量删除词条及关联语境的函数；Dashboard hook 暴露删除并重算摘要；Dashboard 组件维护当前列表的选择状态。复用现有 `VocabPill`，只增加可选态属性，避免影响其他调用方。

**Tech Stack:** TypeScript、React、IndexedDB、Vitest、Puppeteer

## Global Constraints

- 不修改公共数据库 schema。
- 不改变总览、每日回味、设置和现有词卡功能。
- 删除生词与删除已掌握词使用同一条数据路径。
- 生产代码修改前必须先看到对应测试按预期失败。

---

### Task 1: 原子删除词条和关联语境

**Files:**
- Modify: `src/shared/db.ts`
- Test: `src/__tests__/db.test.ts`

**Interfaces:**
- Consumes: IndexedDB stores `vocab` and `vocab_contexts`
- Produces: `deleteVocabRecords(db: IDBDatabase, ids: string[]): Promise<void>`

- [x] **Step 1: 写失败测试**

在 `db.test.ts` 创建两个词及各自语境，调用 `deleteVocabRecords(db, [first.id])`，断言第一个词及语境消失、第二个词及语境保留。

- [x] **Step 2: 验证 RED**

Run: `npm test -- src/__tests__/db.test.ts`
Expected: FAIL，提示 `deleteVocabRecords` 尚未导出。

- [x] **Step 3: 最小实现**

在一个包含 `vocab` 与 `vocab_contexts` 的 `readwrite` 事务内，按 `by_vocab_id` 索引逐项删除关联语境，再删除词条；空数组直接返回。

- [x] **Step 4: 验证 GREEN**

Run: `npm test -- src/__tests__/db.test.ts`
Expected: PASS。

### Task 2: 总览选择与删除交互

**Files:**
- Modify: `src/options/hooks/useDashboardData.ts`
- Modify: `src/options/tabs/Dashboard.tsx`
- Modify: `src/options/components/VocabPill.tsx`
- Modify: `options.css`
- Test: `src/__tests__/dashboard-vocab.test.ts`
- Test: `tests/acceptance/browser-test.mjs`

**Interfaces:**
- Consumes: `deleteVocabRecords(db, ids)`
- Produces: `deleteVocab(ids: string[]): Promise<boolean>`；`VocabPill` 的 `selected` 与 `onSelect` 可选属性

- [x] **Step 1: 写失败测试**

为总览数据增加删除后摘要测试；在浏览器验收中点击生词卡片和删除按钮，断言生词数量归零，再对已掌握列表执行同样操作并断言数量归零。

- [x] **Step 2: 验证 RED**

Run: `npm test -- src/__tests__/dashboard-vocab.test.ts`
Expected: FAIL，删除摘要接口或选择行为尚不存在。

- [x] **Step 3: 最小实现**

hook 调用批量删除并从本地 state 移除成功删除记录后重算摘要。Dashboard 使用 `Set<string>` 管理选择，列表切换时清空；删除按钮显示 `删除` 或 `删除 (N)`。`VocabPill` 仅在传入 `onSelect` 时变为按钮语义和可选样式。

- [x] **Step 4: 验证 GREEN**

Run: `npm test -- src/__tests__/dashboard-vocab.test.ts src/__tests__/db.test.ts`
Expected: PASS。

- [x] **Step 5: 完整验证**

Run: `npm run typecheck && npm test && npm run build && npm run test:acceptance`
Expected: 全部退出码为 0，浏览器验收覆盖生词和已掌握删除。
