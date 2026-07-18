# Tooltip 勾选状态图标移除设计

## 目标

移除单词 Tooltip 中位于“句型分析”和“+ 生词”之间的独立圆形勾选状态图标。其他 Tooltip 内容、操作顺序和行为保持不变。

## 修改范围

- 从 `buildWordTooltipMarkup()` 的主操作行中删除 `.enlearn-tooltip-status` 元素。
- 从 `WordTooltipViewModel` 删除仅供该元素使用的 `checkUrl`。
- 从 Tooltip 初始化中删除 `icons/check.svg` URL 创建和传递。
- 删除 `.enlearn-tooltip-status` 专属样式。
- 从 manifest 的 web accessible resources 中移除不再使用的 `icons/check.svg`；保留图标文件本身，不影响仓库其他资源。

## 保持不变

- 单词、音标、发音按钮和中文释义继续显示。
- “掰词”“句型分析”“+ 生词”“掌握了”继续显示并保持原行为。
- 展开/收起、AI 降级、句型分析和 Tooltip 定位逻辑不变。
- 不修改总览、每日回味、设置或 Popup。

## 测试

- 单元测试断言生成的 Tooltip HTML 不包含 `.enlearn-tooltip-status` 和 `check.svg`。
- 浏览器验收断言勾选图标不存在，同时继续验证发音、句型分析、生词和掌握操作。
- 运行类型检查、完整单测、构建和浏览器验收。
- 重新生成 Chrome 与 Firefox 安装包并校验 ZIP。
