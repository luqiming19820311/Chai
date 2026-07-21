import {
  areKeyboardShortcutsEqual,
  shortcutFromKeyboardEvent,
  type KeyboardShortcut,
  type ShortcutAction,
  type ShortcutKeyboardEvent,
  type TooltipShortcutSettings,
} from "../shared/keyboard-shortcuts.ts";

export type ShortcutRecorderKeyResult =
  | { kind: "cancel" }
  | { kind: "draft"; shortcut: KeyboardShortcut | null }
  | { kind: "ignore" }
  | { kind: "invalid" };

interface RecorderKeyboardEvent extends ShortcutKeyboardEvent {
  key: string;
}

const MODIFIER_CODES = new Set([
  "AltLeft",
  "AltRight",
  "ControlLeft",
  "ControlRight",
  "MetaLeft",
  "MetaRight",
  "ShiftLeft",
  "ShiftRight",
]);

export function resolveShortcutRecorderKey(
  event: RecorderKeyboardEvent,
): ShortcutRecorderKeyResult {
  if (event.key === "Escape") return { kind: "cancel" };
  if (event.key === "Backspace" || event.key === "Delete") {
    return { kind: "draft", shortcut: null };
  }
  if (MODIFIER_CODES.has(event.code)) return { kind: "ignore" };

  const shortcut = shortcutFromKeyboardEvent(event);
  return shortcut ? { kind: "draft", shortcut } : { kind: "invalid" };
}

export function findShortcutConflict(
  action: ShortcutAction,
  shortcut: KeyboardShortcut | null,
  settings: TooltipShortcutSettings,
): ShortcutAction | null {
  if (!shortcut) return null;
  const otherAction: ShortcutAction = action === "analyzeWord"
    ? "analyzeSentence"
    : "analyzeWord";
  return areKeyboardShortcutsEqual(shortcut, settings[otherAction])
    ? otherAction
    : null;
}
