# Tooltip 状态图标移除实施计划

> **For Codex:** 使用 `superpowers:executing-plans` 按以下步骤逐项实现并验证。

**目标：** 移除单词 Tooltip 中独立的圆形勾选状态图标，保持释义、发音、句型分析、生词和掌握功能不变。

**方案：** 从视图模型、HTML、样式和运行时资源声明中完整移除该图标链路。用单元测试锁定“不渲染状态图标”，并更新浏览器验收测试验证图标消失及其他 Tooltip 内容仍在。

**技术栈：** TypeScript、Vitest、Chrome MV3、Playwright 浏览器验收脚本

---

### Task 1：移除 Tooltip 独立状态图标

**Files:**
- Modify: `src/__tests__/word-tooltip-view.test.ts`
- Modify: `src/content/word-tooltip-view.ts`
- Modify: `src/content/word-tooltip.ts`
- Modify: `src/content/word-tooltip-styles.ts`
- Modify: `tests/acceptance/browser-test.mjs`
- Modify: `manifest.json`

**Step 1：写失败测试**

在 Tooltip 视图测试中断言输出不包含 `.enlearn-tooltip-status` 和 `check.svg`。

**Step 2：运行测试确认失败**

Run: `npm test -- src/__tests__/word-tooltip-view.test.ts`

Expected: FAIL，旧实现仍输出状态图标。

**Step 3：最小实现**

删除 `checkUrl` 视图参数、状态图标 HTML、对应 CSS、运行时 URL 创建和 `manifest.json` 中的 `icons/check.svg` 暴露声明。

**Step 4：更新浏览器验收测试**

将原来的状态文案断言改为状态图标不存在断言；保留 Tooltip 其他元素和交互断言。

**Step 5：运行聚焦验证**

Run: `npm test -- src/__tests__/word-tooltip-view.test.ts`

Expected: PASS。

**Step 6：完整验证与打包**

Run: `npm run typecheck`
Run: `npm test`
Run: `npm run build`
Run: `npm run test:acceptance`
Run: `npm run release`

Expected: 全部通过，生成最新安装包。
