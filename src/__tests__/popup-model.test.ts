import { describe, expect, it } from "vitest";
import {
  ASSIST_MODES,
  VOCAB_OPTIONS,
  configToAssistMode,
} from "../popup/model.ts";

describe("popup model", () => {
  it("maps the three visible assist modes to the existing 1/3/5 settings", () => {
    expect(ASSIST_MODES.map(mode => mode.level)).toEqual([1, 3, 5]);
    expect(ASSIST_MODES.map(mode => mode.label)).toEqual(["少拆", "适中", "多拆"]);
  });

  it("selects the nearest visible assist mode from stored sensitivity", () => {
    expect(configToAssistMode(5)).toBe("low");
    expect(configToAssistMode(3)).toBe("medium");
    expect(configToAssistMode(1)).toBe("high");
  });

  it("lists all eight vocabulary options with 尽量标注 first", () => {
    expect(VOCAB_OPTIONS).toEqual([
      ["all", "尽量标注"],
      ["junior", "初中以上"],
      ["senior", "高中以上"],
      ["gaokao", "高考以上"],
      ["cet4", "四级以上"],
      ["cet6", "六级以上"],
      ["postgraduate", "考研以上"],
      ["advanced", "只标进阶"],
    ]);
  });
});
