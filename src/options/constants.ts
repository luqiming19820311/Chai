import { PROVIDER_META, type ProviderKey, type PatternKey } from "../shared/types.ts";

export const PROVIDER_GROUPS: readonly (readonly ProviderKey[])[] = [
  ["gemini", "chatgpt", "deepseek", "qwen", "kimi", "glm", "glm_coding"],
  ["kimi_coding", "minimax", "minimax_coding", "mimo", "mimo_coding"],
];

/** Provider 显示名 + 可用模型列表 + 提示文字 */
export const PROVIDER_INFO: Record<
  ProviderKey,
  { label: string; models: string[]; hint: string; keyPlaceholder: string; subscriptionNotice?: string }
> = {
  gemini: {
    label: PROVIDER_META.gemini.label,
    models: [...PROVIDER_META.gemini.models],
    hint: "3.1 Flash-Lite 最新最快，有免费额度。2.5 Flash 更稳定。",
    keyPlaceholder: "填入你的 API Key",
  },
  chatgpt: {
    label: PROVIDER_META.chatgpt.label,
    models: [...PROVIDER_META.chatgpt.models],
    hint: "4.1-mini 结构化输出稳定，适合拆句分析。nano 更便宜但质量略低。",
    keyPlaceholder: "填入你的 API Key",
  },
  deepseek: {
    label: PROVIDER_META.deepseek.label,
    models: [...PROVIDER_META.deepseek.models],
    hint: "中文输出最自然，价格便宜，推荐首选。",
    keyPlaceholder: "填入你的 API Key",
  },
  qwen: {
    label: PROVIDER_META.qwen.label,
    models: [...PROVIDER_META.qwen.models],
    hint: "qwen3-flash 速度快价格低。qwen-plus 质量更好。",
    keyPlaceholder: "填入你的 API Key",
  },
  kimi: {
    label: PROVIDER_META.kimi.label,
    models: [...PROVIDER_META.kimi.models],
    hint: "K2.5 是当前主力模型。moonshot-v1 是旧版。",
    keyPlaceholder: "填入你的 API Key",
  },
  glm: {
    label: PROVIDER_META.glm.label,
    models: [...PROVIDER_META.glm.models],
    hint: "GLM-5.2 是当前旗舰文本模型，连接成功后会刷新可用文本模型。",
    keyPlaceholder: "填入智谱 API Key",
  },
  glm_coding: {
    label: PROVIDER_META.glm_coding.label,
    models: [...PROVIDER_META.glm_coding.models],
    hint: "默认使用官方推荐的 GLM-4.7，连接成功后会刷新套餐可用文本模型。",
    keyPlaceholder: "填入 GLM Coding API Key",
    subscriptionNotice: "GLM Coding Plan 仅限官方支持的编程工具场景；用于本扩展前请自行确认服务条款。",
  },
  kimi_coding: {
    label: PROVIDER_META.kimi_coding.label,
    models: [...PROVIDER_META.kimi_coding.models],
    hint: "默认使用所有会员可用的 kimi-for-coding；更高套餐可选择 K3 或 HighSpeed。",
    keyPlaceholder: "填入 Kimi Code API Key",
    subscriptionNotice: "订阅套餐仅面向官方允许的编程工具场景；用于本扩展前请自行确认服务条款。",
  },
  minimax: {
    label: PROVIDER_META.minimax.label,
    models: [...PROVIDER_META.minimax.models],
    hint: "MiniMax M2.7 适合结构化分析，连接成功后会刷新可用文本模型。",
    keyPlaceholder: "填入 MiniMax API Key",
  },
  minimax_coding: {
    label: PROVIDER_META.minimax_coding.label,
    models: [...PROVIDER_META.minimax_coding.models],
    hint: "使用 MiniMax Token Plan 独立 Key，与普通按量 API Key 不互通。",
    keyPlaceholder: "填入 sk-cp-...",
    subscriptionNotice: "订阅套餐仅面向官方允许的编程工具场景；用于本扩展前请自行确认服务条款。",
  },
  mimo: {
    label: PROVIDER_META.mimo.label,
    models: [...PROVIDER_META.mimo.models],
    hint: "MiMo V2.5 速度与成本更均衡，Pro 适合更复杂的句型分析。",
    keyPlaceholder: "填入 sk-...",
  },
  mimo_coding: {
    label: PROVIDER_META.mimo_coding.label,
    models: [...PROVIDER_META.mimo_coding.models],
    hint: "使用小米 MiMo Token Plan 中国区独立 Key，与普通按量 Key 不互通。",
    keyPlaceholder: "填入 tp-...",
    subscriptionNotice: "MiMo Token Plan 官方限定编程工具用途；用于本扩展可能不符合服务条款。",
  },
};

/** 句式 key → 中文名映射 */
export const PATTERN_LABELS: Record<PatternKey, string> = {
  insertion: "插入补充",
  background_first: "先说背景",
  nested: "层层嵌套",
  long_list: "超长列举",
  inverted: "倒装",
  long_subject: "超长主语",
  omission: "省略",
  contrast: "对比转折",
  condition: "条件假设",
  long_modifier: "超长修饰",
  other: "其他",
};
