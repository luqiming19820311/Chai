# 掰it（bai-it）项目上下文

> 用途：新会话启动时快速恢复项目背景、当前状态、关键决策与验证入口。
> 当前版本备注：**V1.0.0 — 基本功能0.25**

## 1. 项目定位

掰it 是一个纯本地 Chrome Manifest V3 扩展，帮助用户阅读英文网页：

- 自动识别英文长句并在页面内做本地结构化拆分；
- 对无法自动拆分的句子提供手动触发；
- 使用离线词频表、词典和词形映射标注生词；
- 用户可选 Provider，通过 LLM 做手动深度分析；
- 所有学习数据存储在本地 IndexedDB，不需要登录或自建后端。

## 2. 当前状态

- 版本：`0.2.5`（本次远程仓库备注为 `V1.0.0`，说明为“基本功能0.25”）
- 构建：通过
- 类型检查：通过
- 单元测试：237/237 通过
- 浏览器验收：通过，使用本地 HTTP fixture，不依赖外网或登录态
- 安装包：`bai-it-v0.2.5.zip`
- 当前工作区原本不是 Git 仓库，本次会初始化 Git 并推送到 GitHub

## 3. 关键架构

```text
网页
  │
  ▼
Content Script（content/index.ts）
  ├─ DOM 候选扫描与增量 MutationObserver
  ├─ scan-rules 本地拆分
  ├─ renderer 注入分块、生词和手动触发器
  └─ chrome.runtime.sendMessage
          │
          ▼
Background Service Worker（background/index.ts）
  ├─ 配置与站点开关
  ├─ ChunkBatchQueue 合并 LLM 请求
  ├─ cache 缓存
  ├─ LLM adapter 调用 Provider
  └─ IndexedDB DAO 写入待分析句、生词和学习记录
          │
          ├─ chrome.storage.sync：非敏感偏好
          ├─ chrome.storage.local：API Key、统计、已掌握词
          └─ IndexedDB：学习记录、待分析句、生词上下文

Options React 页面
  ├─ Dashboard / DailyReview / Sentences / Settings
  ├─ onboarding 状态
  └─ Provider 配置与连接测试
```

## 4. 已完成的关键决策

### 页面处理策略

- 不再按站点区分“扫读模式”和“细读模式”。所有英文网页统一使用本地自动处理。
- 本地规则处理优先，不能拆分的句子保留手动触发入口。
- LLM 只在手动触发或 Options 管理端分析待处理句时调用。
- MutationObserver 只调度发生变化的 DOM 子树，并合并嵌套扫描根，避免每次全页扫描。

### 配置与安全

- `chrome.storage.sync` 仅保存非敏感偏好。
- API Key 保存在 `chrome.storage.local` 的 `llmApiKeys` 中。
- 兼容旧版本配置：首次读取时把旧同步区 API Key 迁移到本地区并清空同步区。
- React 句式说明使用安全的表达式解析器，不再使用 `dangerouslySetInnerHTML`。

### 批处理与状态

- LLM 请求使用 `ChunkBatchQueue`，相同句子只处理一次，但所有等待者都会收到结果。
- Tab 暂停状态使用 `chrome.storage.session`，Service Worker 重启后可恢复。
- Tab 状态优先级为 `disabled > paused > active`；站点重新启用会清除遗留 paused 状态。

### 数据闭环

- 保存句子时同步记录新词遇见上下文。
- LLM 分析返回的新词会更新已有词条或创建缺失词条。
- IndexedDB 仍是学习记录、待分析句和词汇数据的本地事实来源。

## 5. 重要文件修改记录

### 配置与安全

- `src/shared/types.ts`：补全配置默认值和 `normalizeConfig`。
- `src/shared/config-storage.ts`：实现 sync/local 分离、旧 Key 迁移和保存逻辑。
- `src/options/hooks/useConfig.ts`：改用统一配置存储。
- `src/options/format-expression.ts`：安全渲染 `**bold**` 和换行表达式。
- `PRIVACY.md`、`docs/architecture.md`：同步实际本地存储和隐私行为。

### Background 与数据层

- `src/background/index.ts`：站点开关、Tab 状态、批处理和分析流程修复。
- `src/background/batch-queue.ts`：可测试的批处理队列，解决重复句 Promise 悬挂。
- `src/background/tab-state.ts`：Tab 状态转换与优先级纯逻辑。
- `src/shared/db.ts`：增加生词遇见上下文记录。

### Content Script

- `src/content/index.ts`：统一页面处理、增量扫描、暂停/恢复清理和动态 DOM 处理。
- `src/content/scan-roots.ts`：扫描根去重纯函数。

### Options 与测试

- `src/options/logic.ts`：引导状态、待分析条件和 Provider 选择逻辑。
- `src/options/hooks/useOnboardingState.ts`、`useSentences.ts`、`App.tsx`：修复无 API 状态展示。
- `src/__tests__/`：新增配置、安全渲染、批处理、Tab 状态、扫描根等测试。
- `tests/acceptance/browser-test.mjs`：替换过期的多脚本验收，使用本地 fixture 做无网络浏览器验收。
- `docs/testing.md`：更新当前验收入口和测试说明。

## 6. 常用命令

```bash
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
npm run test:acceptance
```

输出安装包：

```bash
cd dist
zip -r ../bai-it-v0.2.5.zip .
```

## 7. 下一会话建议

1. 先读取本文件和 `AGENTS.md`。
2. 执行 `npm run typecheck && npm test && npm run build`。
3. 若修改扩展行为，再执行 `npm run test:acceptance`。
4. 不要把 `.env`、API Key 或用户本地数据提交到 Git。
5. 发布到 Chrome Web Store 前，确认 `manifest.json` 版本号与发布说明一致。

