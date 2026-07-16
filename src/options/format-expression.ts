import { createElement, Fragment, type ReactNode } from "react";

/** 将 LLM 文本解析为仅支持加粗和换行的安全 React 节点。 */
export function formatExpression(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\n)/g).filter(Boolean).map((part, index) => {
    if (part === "\n") {
      return createElement("br", { key: index });
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return createElement("strong", { key: index }, part.slice(2, -2));
    }
    return createElement(Fragment, { key: index }, part);
  });
}
