import { describe, expect, it } from "vitest";
import {
  DEFAULT_TOOLTIP_SHORTCUTS,
  TOOLTIP_SHORTCUTS_STORAGE_KEY,
  areKeyboardShortcutsEqual,
  bindTooltipShortcutSettings,
  eventMatchesKeyboardShortcut,
  formatKeyboardShortcut,
  loadTooltipShortcutSettings,
  matchTooltipShortcutAction,
  normalizeKeyboardShortcut,
  normalizeTooltipShortcutSettings,
  shortcutFromKeyboardEvent,
  type ShortcutStorage,
  type ShortcutStorageChanges,
  type StorageChangeListener,
} from "../shared/keyboard-shortcuts.ts";

class MemoryStorage implements ShortcutStorage {
  data: Record<string, unknown>;
  failGet = false;
  failSet = false;

  constructor(initial: Record<string, unknown> = {}) {
    this.data = { ...initial };
  }

  async get(key: string): Promise<Record<string, unknown>> {
    if (this.failGet) throw new Error("get failed");
    return key in this.data ? { [key]: this.data[key] } : {};
  }

  async set(items: Record<string, unknown>): Promise<void> {
    if (this.failSet) throw new Error("set failed");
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

  emit(value: unknown, areaName = "sync"): void {
    const changes = { [TOOLTIP_SHORTCUTS_STORAGE_KEY]: { newValue: value } };
    for (const listener of this.listeners) listener(changes, areaName);
  }
}

const wordShortcut = {
  code: "KeyD",
  ctrl: false,
  alt: false,
  shift: true,
  meta: true,
};

const sentenceShortcut = {
  code: "KeyS",
  ctrl: true,
  alt: true,
  shift: false,
  meta: false,
};

describe("keyboard shortcut normalization", () => {
  it("defaults both Tooltip actions to unset", () => {
    expect(normalizeTooltipShortcutSettings(undefined)).toEqual(DEFAULT_TOOLTIP_SHORTCUTS);
  });

  it("accepts a non-modifier key only when Meta, Ctrl, or Alt is held", () => {
    expect(normalizeKeyboardShortcut(wordShortcut)).toEqual(wordShortcut);
    expect(normalizeKeyboardShortcut({ ...wordShortcut, meta: false })).toBeNull();
    expect(normalizeKeyboardShortcut({ ...wordShortcut, meta: false, shift: false })).toBeNull();
  });

  it("rejects modifier-only and recorder-control keys", () => {
    expect(normalizeKeyboardShortcut({ ...wordShortcut, code: "ShiftLeft" })).toBeNull();
    expect(normalizeKeyboardShortcut({ ...wordShortcut, code: "Escape" })).toBeNull();
    expect(normalizeKeyboardShortcut({ ...wordShortcut, code: "Backspace" })).toBeNull();
    expect(normalizeKeyboardShortcut({ ...wordShortcut, code: "Delete" })).toBeNull();
  });

  it("normalizes invalid stored actions independently", () => {
    expect(normalizeTooltipShortcutSettings({
      analyzeWord: wordShortcut,
      analyzeSentence: { code: "KeyS", ctrl: false, alt: false, shift: true, meta: false },
    })).toEqual({ analyzeWord: wordShortcut, analyzeSentence: null });
  });

  it("captures normalized modifier state from a keyboard event", () => {
    expect(shortcutFromKeyboardEvent({
      code: "KeyK",
      ctrlKey: true,
      altKey: false,
      shiftKey: true,
      metaKey: false,
    })).toEqual({ code: "KeyK", ctrl: true, alt: false, shift: true, meta: false });
    expect(shortcutFromKeyboardEvent({
      code: "KeyK",
      ctrlKey: false,
      altKey: false,
      shiftKey: true,
      metaKey: false,
    })).toBeNull();
  });
});

describe("keyboard shortcut display and matching", () => {
  it("formats shortcuts for macOS and other platforms", () => {
    expect(formatKeyboardShortcut(wordShortcut, "MacIntel")).toBe("⌘⇧D");
    expect(formatKeyboardShortcut(wordShortcut, "Win32")).toBe("Meta + Shift + D");
    expect(formatKeyboardShortcut(sentenceShortcut, "Linux x86_64")).toBe("Ctrl + Alt + S");
  });

  it("compares and matches the full physical-key combination", () => {
    expect(areKeyboardShortcutsEqual(wordShortcut, { ...wordShortcut })).toBe(true);
    expect(areKeyboardShortcutsEqual(wordShortcut, sentenceShortcut)).toBe(false);
    expect(eventMatchesKeyboardShortcut({
      code: "KeyD",
      ctrlKey: false,
      altKey: false,
      shiftKey: true,
      metaKey: true,
    }, wordShortcut)).toBe(true);
    expect(eventMatchesKeyboardShortcut({
      code: "KeyD",
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      metaKey: true,
    }, wordShortcut)).toBe(false);
  });

  it("resolves the matching Tooltip action", () => {
    const settings = { analyzeWord: wordShortcut, analyzeSentence: sentenceShortcut };
    expect(matchTooltipShortcutAction({
      code: "KeyS",
      ctrlKey: true,
      altKey: true,
      shiftKey: false,
      metaKey: false,
    }, settings)).toBe("analyzeSentence");
    expect(matchTooltipShortcutAction({
      code: "KeyX",
      ctrlKey: true,
      altKey: false,
      shiftKey: false,
      metaKey: false,
    }, settings)).toBeNull();
  });
});

describe("Tooltip shortcut storage binding", () => {
  it("loads stored settings and falls back safely when storage fails", async () => {
    const stored = new MemoryStorage({
      [TOOLTIP_SHORTCUTS_STORAGE_KEY]: { analyzeWord: wordShortcut, analyzeSentence: null },
    });
    const failing = new MemoryStorage();
    failing.failGet = true;

    expect(await loadTooltipShortcutSettings(stored)).toEqual({
      analyzeWord: wordShortcut,
      analyzeSentence: null,
    });
    expect(await loadTooltipShortcutSettings(failing)).toEqual(DEFAULT_TOOLTIP_SHORTCUTS);
  });

  it("persists updates, emits changes, and listens only to sync storage", async () => {
    const storage = new MemoryStorage();
    const changes = new MemoryChanges();
    const observed: Array<string | null> = [];
    const binding = await bindTooltipShortcutSettings({
      storage,
      storageChanges: changes,
      onChange: settings => observed.push(settings.analyzeWord?.code ?? null),
    });

    await binding.setShortcut("analyzeWord", wordShortcut);
    expect(storage.data[TOOLTIP_SHORTCUTS_STORAGE_KEY]).toEqual({
      analyzeWord: wordShortcut,
      analyzeSentence: null,
    });
    expect(binding.settings.analyzeWord).toEqual(wordShortcut);

    changes.emit({ analyzeWord: sentenceShortcut, analyzeSentence: null }, "local");
    expect(binding.settings.analyzeWord).toEqual(wordShortcut);

    changes.emit({ analyzeWord: sentenceShortcut, analyzeSentence: null });
    expect(binding.settings.analyzeWord).toEqual(sentenceShortcut);
    expect(observed).toEqual([null, "KeyD", "KeyS"]);

    binding.dispose();
    changes.emit({ analyzeWord: wordShortcut, analyzeSentence: null });
    expect(binding.settings.analyzeWord).toEqual(sentenceShortcut);
  });

  it("keeps the previous value when persistence fails", async () => {
    const storage = new MemoryStorage({
      [TOOLTIP_SHORTCUTS_STORAGE_KEY]: { analyzeWord: wordShortcut, analyzeSentence: null },
    });
    const binding = await bindTooltipShortcutSettings({
      storage,
      storageChanges: new MemoryChanges(),
    });
    storage.failSet = true;

    await expect(binding.setShortcut("analyzeWord", sentenceShortcut)).rejects.toThrow("set failed");
    expect(binding.settings.analyzeWord).toEqual(wordShortcut);
  });
});
