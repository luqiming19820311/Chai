import type { BaitConfig, VocabLevel } from "../shared/types.ts";

export const ASSIST_MODES = [
  {
    key: "low",
    label: "少拆",
    level: 1,
    hint: "只拆长难句，简单句不动",
    config: { chunkGranularity: "coarse", scanThreshold: "long", sensitivity: 5 },
  },
  {
    key: "medium",
    label: "适中",
    level: 3,
    hint: "复杂句自动拆，简单句不打扰",
    config: { chunkGranularity: "medium", scanThreshold: "medium", sensitivity: 3 },
  },
  {
    key: "high",
    label: "多拆",
    level: 5,
    hint: "尽量都拆开",
    config: { chunkGranularity: "fine", scanThreshold: "short", sensitivity: 1 },
  },
] as const satisfies ReadonlyArray<{
  key: string;
  label: string;
  level: number;
  hint: string;
  config: Partial<BaitConfig>;
}>;

export type AssistModeKey = typeof ASSIST_MODES[number]["key"];

export function configToAssistMode(sensitivity: number): AssistModeKey {
  if (sensitivity >= 4) return "low";
  if (sensitivity <= 2) return "high";
  return "medium";
}

export const DISPLAY_MODES = {
  structure: {
    label: "详细",
    description: "拆成段，缩进显示主从关系",
    intensity: 5,
    html: [
      '<span class="line line-main">She finished the project</span>',
      '<span class="line line-sub1">that no one thought was possible,</span>',
      '<span class="line line-sub2">before the deadline.</span>',
    ].join(""),
  },
  lines: {
    label: "简洁",
    description: "只分行，不加额外标记",
    intensity: 3,
    html: [
      '<span class="line">She finished the project</span>',
      '<span class="line">that no one thought was possible,</span>',
      '<span class="line">before the deadline.</span>',
    ].join(""),
  },
  light: {
    label: "轻微",
    description: "不分行，次要部分变淡",
    intensity: 1,
    html: '<span class="line line-main">She finished the project </span>'
      + '<span class="line line-sub">that no one thought was possible, before the deadline.</span>',
  },
} as const;

export type DisplayModeKey = keyof typeof DISPLAY_MODES;

export function intensityToDisplayMode(intensity: number): DisplayModeKey {
  if (intensity >= 4) return "structure";
  if (intensity >= 2) return "lines";
  return "light";
}

export const VOCAB_OPTIONS: ReadonlyArray<readonly [VocabLevel, string]> = [
  ["all", "尽量标注"],
  ["junior", "初中以上"],
  ["senior", "高中以上"],
  ["gaokao", "高考以上"],
  ["cet4", "四级以上"],
  ["cet6", "六级以上"],
  ["postgraduate", "考研以上"],
  ["advanced", "只标进阶"],
];
