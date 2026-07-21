export const TOOLTIP_SHORTCUTS_STORAGE_KEY = "tooltipShortcuts";

export type ShortcutAction = "analyzeWord" | "analyzeSentence";

export interface KeyboardShortcut {
  code: string;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
}

export interface TooltipShortcutSettings {
  analyzeWord: KeyboardShortcut | null;
  analyzeSentence: KeyboardShortcut | null;
}

export const DEFAULT_TOOLTIP_SHORTCUTS: TooltipShortcutSettings = {
  analyzeWord: null,
  analyzeSentence: null,
};

export interface ShortcutKeyboardEvent {
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

export interface ShortcutStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export type StorageChangeListener = (
  changes: Record<string, { newValue?: unknown }>,
  areaName: string,
) => void;

export interface ShortcutStorageChanges {
  addListener(listener: StorageChangeListener): void;
  removeListener(listener: StorageChangeListener): void;
}

export interface TooltipShortcutSettingsBinding {
  readonly settings: TooltipShortcutSettings;
  setShortcut(action: ShortcutAction, shortcut: KeyboardShortcut | null): Promise<void>;
  dispose(): void;
}

export interface BindTooltipShortcutSettingsOptions {
  storage?: ShortcutStorage;
  storageChanges?: ShortcutStorageChanges;
  onChange?: (settings: TooltipShortcutSettings) => void;
}

const INVALID_CODES = new Set([
  "AltLeft",
  "AltRight",
  "Backspace",
  "ControlLeft",
  "ControlRight",
  "Delete",
  "Escape",
  "MetaLeft",
  "MetaRight",
  "ShiftLeft",
  "ShiftRight",
]);

const CODE_LABELS: Record<string, string> = {
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  Backquote: "`",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Comma: ",",
  Enter: "Enter",
  Equal: "=",
  Minus: "-",
  Period: ".",
  Quote: "'",
  Semicolon: ";",
  Slash: "/",
  Space: "Space",
  Tab: "Tab",
};

function cloneSettings(settings: TooltipShortcutSettings): TooltipShortcutSettings {
  return {
    analyzeWord: settings.analyzeWord ? { ...settings.analyzeWord } : null,
    analyzeSentence: settings.analyzeSentence ? { ...settings.analyzeSentence } : null,
  };
}

export function normalizeKeyboardShortcut(value: unknown): KeyboardShortcut | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<KeyboardShortcut>;
  if (typeof raw.code !== "string" || !raw.code || INVALID_CODES.has(raw.code)) return null;

  const shortcut: KeyboardShortcut = {
    code: raw.code,
    ctrl: raw.ctrl === true,
    alt: raw.alt === true,
    shift: raw.shift === true,
    meta: raw.meta === true,
  };
  return shortcut.ctrl || shortcut.alt || shortcut.meta ? shortcut : null;
}

export function normalizeTooltipShortcutSettings(value: unknown): TooltipShortcutSettings {
  if (!value || typeof value !== "object") return cloneSettings(DEFAULT_TOOLTIP_SHORTCUTS);
  const raw = value as Partial<TooltipShortcutSettings>;
  return {
    analyzeWord: normalizeKeyboardShortcut(raw.analyzeWord),
    analyzeSentence: normalizeKeyboardShortcut(raw.analyzeSentence),
  };
}

export function shortcutFromKeyboardEvent(event: ShortcutKeyboardEvent): KeyboardShortcut | null {
  return normalizeKeyboardShortcut({
    code: event.code,
    ctrl: event.ctrlKey,
    alt: event.altKey,
    shift: event.shiftKey,
    meta: event.metaKey,
  });
}

export function areKeyboardShortcutsEqual(
  left: KeyboardShortcut | null,
  right: KeyboardShortcut | null,
): boolean {
  if (!left || !right) return left === right;
  return left.code === right.code
    && left.ctrl === right.ctrl
    && left.alt === right.alt
    && left.shift === right.shift
    && left.meta === right.meta;
}

export function eventMatchesKeyboardShortcut(
  event: ShortcutKeyboardEvent,
  shortcut: KeyboardShortcut | null,
): boolean {
  if (!shortcut) return false;
  return event.code === shortcut.code
    && event.ctrlKey === shortcut.ctrl
    && event.altKey === shortcut.alt
    && event.shiftKey === shortcut.shift
    && event.metaKey === shortcut.meta;
}

export function matchTooltipShortcutAction(
  event: ShortcutKeyboardEvent,
  settings: TooltipShortcutSettings,
): ShortcutAction | null {
  if (eventMatchesKeyboardShortcut(event, settings.analyzeWord)) return "analyzeWord";
  if (eventMatchesKeyboardShortcut(event, settings.analyzeSentence)) return "analyzeSentence";
  return null;
}

export function formatKeyboardShortcut(
  shortcut: KeyboardShortcut,
  platform = typeof navigator === "undefined" ? "" : navigator.platform,
): string {
  const key = formatCode(shortcut.code);
  if (/Mac|iPhone|iPad/i.test(platform)) {
    return [
      shortcut.meta ? "⌘" : "",
      shortcut.ctrl ? "⌃" : "",
      shortcut.alt ? "⌥" : "",
      shortcut.shift ? "⇧" : "",
      key,
    ].join("");
  }
  return [
    shortcut.ctrl ? "Ctrl" : "",
    shortcut.alt ? "Alt" : "",
    shortcut.meta ? "Meta" : "",
    shortcut.shift ? "Shift" : "",
    key,
  ].filter(Boolean).join(" + ");
}

function formatCode(code: string): string {
  if (code.startsWith("Key") && code.length === 4) return code.slice(3);
  if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
  if (code.startsWith("Numpad") && code.length === 7) return `Num ${code.slice(6)}`;
  return CODE_LABELS[code] ?? code;
}

export async function loadTooltipShortcutSettings(
  storage: ShortcutStorage = chrome.storage.sync,
): Promise<TooltipShortcutSettings> {
  try {
    const stored = await storage.get(TOOLTIP_SHORTCUTS_STORAGE_KEY);
    return normalizeTooltipShortcutSettings(stored[TOOLTIP_SHORTCUTS_STORAGE_KEY]);
  } catch {
    return cloneSettings(DEFAULT_TOOLTIP_SHORTCUTS);
  }
}

export async function bindTooltipShortcutSettings(
  options: BindTooltipShortcutSettingsOptions = {},
): Promise<TooltipShortcutSettingsBinding> {
  const storage = options.storage ?? chrome.storage.sync;
  const storageChanges = options.storageChanges ?? chrome.storage.onChanged;
  let settings = await loadTooltipShortcutSettings(storage);

  const apply = (value: unknown): void => {
    settings = normalizeTooltipShortcutSettings(value);
    options.onChange?.(cloneSettings(settings));
  };
  options.onChange?.(cloneSettings(settings));

  const handleStorageChange: StorageChangeListener = (changes, areaName) => {
    if (areaName !== "sync" || !(TOOLTIP_SHORTCUTS_STORAGE_KEY in changes)) return;
    apply(changes[TOOLTIP_SHORTCUTS_STORAGE_KEY].newValue);
  };
  storageChanges.addListener(handleStorageChange);

  return {
    get settings() {
      return cloneSettings(settings);
    },
    async setShortcut(action, shortcut) {
      const next = cloneSettings(settings);
      next[action] = shortcut ? normalizeKeyboardShortcut(shortcut) : null;
      await storage.set({ [TOOLTIP_SHORTCUTS_STORAGE_KEY]: next });
      apply(next);
    },
    dispose() {
      storageChanges.removeListener(handleStorageChange);
    },
  };
}
