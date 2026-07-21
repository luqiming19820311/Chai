import { describe, expect, it } from "vitest";
import {
  findShortcutConflict,
  resolveShortcutRecorderKey,
} from "../options/shortcut-recorder.ts";

const wordShortcut = {
  code: "KeyD",
  ctrl: false,
  alt: false,
  shift: true,
  meta: true,
};

function keyEvent(overrides: Partial<{
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}> = {}) {
  return {
    key: "d",
    code: "KeyD",
    ctrlKey: false,
    altKey: false,
    shiftKey: true,
    metaKey: true,
    ...overrides,
  };
}

describe("shortcut recorder", () => {
  it("turns Escape into cancellation", () => {
    expect(resolveShortcutRecorderKey(keyEvent({ key: "Escape", code: "Escape" })))
      .toEqual({ kind: "cancel" });
  });

  it.each(["Backspace", "Delete"])("turns %s into a clear draft", key => {
    expect(resolveShortcutRecorderKey(keyEvent({ key, code: key })))
      .toEqual({ kind: "draft", shortcut: null });
  });

  it("ignores modifier-only presses and rejects Shift-only combinations", () => {
    expect(resolveShortcutRecorderKey(keyEvent({ key: "Shift", code: "ShiftLeft" })))
      .toEqual({ kind: "ignore" });
    expect(resolveShortcutRecorderKey(keyEvent({
      key: "d",
      code: "KeyD",
      ctrlKey: false,
      altKey: false,
      shiftKey: true,
      metaKey: false,
    }))).toEqual({ kind: "invalid" });
  });

  it("returns a normalized shortcut draft for a valid combination", () => {
    expect(resolveShortcutRecorderKey(keyEvent())).toEqual({
      kind: "draft",
      shortcut: wordShortcut,
    });
  });

  it("finds a conflict only on the other action", () => {
    const settings = { analyzeWord: wordShortcut, analyzeSentence: null };
    expect(findShortcutConflict("analyzeSentence", wordShortcut, settings)).toBe("analyzeWord");
    expect(findShortcutConflict("analyzeWord", wordShortcut, settings)).toBeNull();
    expect(findShortcutConflict("analyzeSentence", null, settings)).toBeNull();
  });
});
