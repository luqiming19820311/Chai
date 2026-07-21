import { describe, expect, it } from "vitest";
import {
  bindTooltipShortcuts,
  isEditableShortcutTarget,
  resolveTooltipShortcutAction,
  type ShortcutKeydownEvent,
  type ShortcutKeydownTarget,
} from "../content/tooltip-shortcuts.ts";
import {
  TOOLTIP_SHORTCUTS_STORAGE_KEY,
  type ShortcutStorage,
  type ShortcutStorageChanges,
  type StorageChangeListener,
} from "../shared/keyboard-shortcuts.ts";

const wordShortcut = {
  code: "KeyD",
  ctrl: false,
  alt: false,
  shift: true,
  meta: true,
};

const sentenceShortcut = {
  code: "KeyS",
  ctrl: false,
  alt: true,
  shift: true,
  meta: false,
};

function shortcutEvent(overrides: Partial<ShortcutKeydownEvent> = {}): ShortcutKeydownEvent {
  return {
    code: "KeyD",
    ctrlKey: false,
    altKey: false,
    shiftKey: true,
    metaKey: true,
    repeat: false,
    isComposing: false,
    defaultPrevented: false,
    target: null,
    preventDefault: () => {},
    stopPropagation: () => {},
    stopImmediatePropagation: () => {},
    ...overrides,
  };
}

class MemoryStorage implements ShortcutStorage {
  data: Record<string, unknown>;

  constructor(value: unknown) {
    this.data = { [TOOLTIP_SHORTCUTS_STORAGE_KEY]: value };
  }

  async get(key: string): Promise<Record<string, unknown>> {
    return { [key]: this.data[key] };
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.data, items);
  }
}

class MemoryChanges implements ShortcutStorageChanges {
  listeners = new Set<StorageChangeListener>();

  addListener(listener: StorageChangeListener): void {
    this.listeners.add(listener);
  }

  removeListener(listener: StorageChangeListener): void {
    this.listeners.delete(listener);
  }

  emit(value: unknown): void {
    for (const listener of this.listeners) {
      listener({ [TOOLTIP_SHORTCUTS_STORAGE_KEY]: { newValue: value } }, "sync");
    }
  }
}

class MemoryTarget implements ShortcutKeydownTarget {
  listener: ((event: ShortcutKeydownEvent) => void) | null = null;
  capture: boolean | undefined;

  addEventListener(_type: "keydown", listener: (event: ShortcutKeydownEvent) => void, capture?: boolean): void {
    this.listener = listener;
    this.capture = capture;
  }

  removeEventListener(_type: "keydown", listener: (event: ShortcutKeydownEvent) => void): void {
    if (this.listener === listener) this.listener = null;
  }

  dispatch(event: ShortcutKeydownEvent): void {
    this.listener?.(event);
  }
}

describe("Tooltip shortcut guards", () => {
  it("recognizes form controls and editable content", () => {
    expect(isEditableShortcutTarget({ tagName: "INPUT" })).toBe(true);
    expect(isEditableShortcutTarget({ tagName: "textarea" })).toBe(true);
    expect(isEditableShortcutTarget({ tagName: "SELECT" })).toBe(true);
    expect(isEditableShortcutTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isEditableShortcutTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isEditableShortcutTarget(null)).toBe(false);
  });

  it("resolves a matching action only when Tooltip interaction is available", () => {
    const settings = { analyzeWord: wordShortcut, analyzeSentence: sentenceShortcut };
    const ready = { canUse: true, tooltipVisible: true, hasCurrentTarget: true };

    expect(resolveTooltipShortcutAction(shortcutEvent(), settings, ready)).toBe("analyzeWord");
    expect(resolveTooltipShortcutAction(shortcutEvent({ repeat: true }), settings, ready)).toBeNull();
    expect(resolveTooltipShortcutAction(shortcutEvent({ isComposing: true }), settings, ready)).toBeNull();
    expect(resolveTooltipShortcutAction(shortcutEvent({ defaultPrevented: true }), settings, ready)).toBeNull();
    expect(resolveTooltipShortcutAction(shortcutEvent({ target: { tagName: "INPUT" } }), settings, ready)).toBeNull();
    expect(resolveTooltipShortcutAction(shortcutEvent(), settings, { ...ready, canUse: false })).toBeNull();
    expect(resolveTooltipShortcutAction(shortcutEvent(), settings, { ...ready, tooltipVisible: false })).toBeNull();
    expect(resolveTooltipShortcutAction(shortcutEvent(), settings, { ...ready, hasCurrentTarget: false })).toBeNull();
  });
});

describe("Tooltip shortcut binding", () => {
  it("listens in capture phase, runs the direct handler, and suppresses only matched events", async () => {
    const target = new MemoryTarget();
    const changes = new MemoryChanges();
    const calls: string[] = [];
    let prevented = 0;
    let stopped = 0;
    let immediatelyStopped = 0;
    const binding = await bindTooltipShortcuts({
      target,
      storage: new MemoryStorage({ analyzeWord: wordShortcut, analyzeSentence: sentenceShortcut }),
      storageChanges: changes,
      canUse: () => true,
      isTooltipVisible: () => true,
      hasCurrentTarget: () => true,
      onAnalyzeWord: () => calls.push("word"),
      onAnalyzeSentence: () => calls.push("sentence"),
    });

    target.dispatch(shortcutEvent({
      preventDefault: () => { prevented += 1; },
      stopPropagation: () => { stopped += 1; },
      stopImmediatePropagation: () => { immediatelyStopped += 1; },
    }));
    target.dispatch(shortcutEvent({ code: "KeyX" }));

    expect(target.capture).toBe(true);
    expect(calls).toEqual(["word"]);
    expect(prevented).toBe(1);
    expect(stopped).toBe(0);
    expect(immediatelyStopped).toBe(1);

    changes.emit({ analyzeWord: null, analyzeSentence: wordShortcut });
    target.dispatch(shortcutEvent());
    expect(calls).toEqual(["word", "sentence"]);

    binding.dispose();
    expect(target.listener).toBeNull();
    expect(changes.listeners.size).toBe(0);
  });
});
