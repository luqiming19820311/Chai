export const BLOCK_TAGS = new Set([
  "DIV", "P", "LI", "BLOCKQUOTE", "TD", "TH",
  "SECTION", "ARTICLE", "ASIDE", "MAIN", "DD", "DT", "FIGCAPTION",
  "OL", "UL", "DL",
  "H1", "H2", "H3", "H4", "H5", "H6",
  "PRE", "HR", "TABLE", "FIGURE", "DETAILS", "SUMMARY",
  "FORM", "FIELDSET",
]);

export const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "SVG", "CANVAS",
  "VIDEO", "AUDIO", "IFRAME", "OBJECT", "EMBED",
  "INPUT", "TEXTAREA", "SELECT", "BUTTON", "LABEL",
  "NAV", "HEADER", "FOOTER",
]);

export const DIRECT_TEXT_SOURCE_SELECTOR = "[data-enlearn-direct-text-source]";

const EXCLUDED_READING_REGIONS = [
  "nav", "header", "footer", "aside",
  '[role="navigation"]', '[role="banner"]', '[role="complementary"]',
  '[role="grid"]', '[role="gridcell"]', '[role="row"]',
  '[role="rowgroup"]', '[role="listbox"]',
].join(", ");

function hasBlockChild(element: Element): boolean {
  return Array.from(element.children).some(child =>
    BLOCK_TAGS.has(child.tagName) ||
    SKIP_TAGS.has(child.tagName) ||
    child.tagName.includes("-"),
  );
}

/**
 * 找出混合块容器中没有独立元素承载的直属长文本。
 * 只给文本节点增加行内来源包装，不触碰同容器中的列表、表格或按钮。
 */
export function findMixedBlockTextSources(
  root: Element,
  isEligibleText: (text: string) => boolean,
): HTMLElement[] {
  const sources: HTMLElement[] = [];
  const existingSources = [
    ...(root.matches(DIRECT_TEXT_SOURCE_SELECTOR) ? [root] : []),
    ...root.querySelectorAll(DIRECT_TEXT_SOURCE_SELECTOR),
  ];
  sources.push(...existingSources as HTMLElement[]);

  const elements = [root, ...root.querySelectorAll("*")];
  for (const element of elements) {
    if (!BLOCK_TAGS.has(element.tagName)) continue;
    if (element.closest(EXCLUDED_READING_REGIONS)) continue;
    if (element.closest(".enlearn-original-hidden, .enlearn-chunked, .enlearn-tooltip")) continue;
    if (!hasBlockChild(element)) continue;

    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType !== Node.TEXT_NODE) continue;
      const text = child.textContent?.trim() ?? "";
      if (!isEligibleText(text)) continue;

      const source = document.createElement("span");
      source.setAttribute("data-enlearn-direct-text-source", "1");
      element.insertBefore(source, child);
      source.appendChild(child);
      sources.push(source);
    }
  }

  return sources;
}

export function unwrapDirectTextSources(root: ParentNode = document): void {
  root.querySelectorAll(DIRECT_TEXT_SOURCE_SELECTOR).forEach(source => {
    source.replaceWith(...Array.from(source.childNodes));
  });
}
