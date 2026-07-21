import {
  bindTooltipShortcutSettings,
  matchTooltipShortcutAction,
  type ShortcutAction,
  type ShortcutKeyboardEvent,
  type ShortcutStorage,
  type ShortcutStorageChanges,
  type TooltipShortcutSettings,
} from "../shared/keyboard-shortcuts.ts";

export interface ShortcutKeydownEvent extends ShortcutKeyboardEvent {
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
  target: unknown;
  preventDefault(): void;
  stopPropagation(): void;
  stopImmediatePropagation(): void;
}

export interface ShortcutKeydownTarget {
  addEventListener(
    type: "keydown",
    listener: (event: ShortcutKeydownEvent) => void,
    capture?: boolean,
  ): void;
  removeEventListener(
    type: "keydown",
    listener: (event: ShortcutKeydownEvent) => void,
    capture?: boolean,
  ): void;
}

export interface TooltipShortcutContext {
  canUse: boolean;
  tooltipVisible: boolean;
  hasCurrentTarget: boolean;
}

interface EditableTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  closest?: (selector: string) => unknown;
}

interface BindTooltipShortcutsOptions {
  target?: ShortcutKeydownTarget;
  storage?: ShortcutStorage;
  storageChanges?: ShortcutStorageChanges;
  canUse: () => boolean;
  isTooltipVisible: () => boolean;
  hasCurrentTarget: () => boolean;
  onAnalyzeWord: () => void;
  onAnalyzeSentence: () => void;
}

export interface TooltipShortcutBinding {
  dispose(): void;
}

export function isEditableShortcutTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as EditableTargetLike;
  const tagName = element.tagName?.toUpperCase();
  if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") return true;
  if (element.isContentEditable) return true;
  return Boolean(element.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])"));
}

export function resolveTooltipShortcutAction(
  event: ShortcutKeydownEvent,
  settings: TooltipShortcutSettings,
  context: TooltipShortcutContext,
): ShortcutAction | null {
  if (!context.canUse || !context.tooltipVisible || !context.hasCurrentTarget) return null;
  if (event.repeat || event.isComposing || event.defaultPrevented) return null;
  if (isEditableShortcutTarget(event.target)) return null;
  return matchTooltipShortcutAction(event, settings);
}

export async function bindTooltipShortcuts(
  options: BindTooltipShortcutsOptions,
): Promise<TooltipShortcutBinding> {
  const target = options.target ?? document as unknown as ShortcutKeydownTarget;
  let settings: TooltipShortcutSettings = {
    analyzeWord: null,
    analyzeSentence: null,
  };
  const settingsBinding = await bindTooltipShortcutSettings({
    storage: options.storage,
    storageChanges: options.storageChanges,
    onChange: nextSettings => { settings = nextSettings; },
  });

  const handleKeydown = (event: ShortcutKeydownEvent): void => {
    const action = resolveTooltipShortcutAction(event, settings, {
      canUse: options.canUse(),
      tooltipVisible: options.isTooltipVisible(),
      hasCurrentTarget: options.hasCurrentTarget(),
    });
    if (!action) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    if (action === "analyzeWord") options.onAnalyzeWord();
    else options.onAnalyzeSentence();
  };

  target.addEventListener("keydown", handleKeydown, true);

  return {
    dispose() {
      target.removeEventListener("keydown", handleKeydown, true);
      settingsBinding.dispose();
    },
  };
}
