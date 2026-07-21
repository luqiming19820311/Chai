import { useState } from "react";
import {
  formatKeyboardShortcut,
  type KeyboardShortcut,
  type ShortcutAction,
  type TooltipShortcutSettings,
} from "../../shared/keyboard-shortcuts.ts";
import {
  findShortcutConflict,
  resolveShortcutRecorderKey,
} from "../shortcut-recorder.ts";

const ACTIONS: ShortcutAction[] = ["analyzeWord", "analyzeSentence"];
const ACTION_LABELS: Record<ShortcutAction, string> = {
  analyzeWord: "拆词",
  analyzeSentence: "句型分析",
};

interface KeyboardShortcutSettingsProps {
  settings: TooltipShortcutSettings;
  loading: boolean;
  onSave: (action: ShortcutAction, shortcut: KeyboardShortcut | null) => Promise<void>;
  platform?: string;
}

interface Feedback {
  action: ShortcutAction;
  message: string;
}

export function KeyboardShortcutSettings({
  settings,
  loading,
  onSave,
  platform,
}: KeyboardShortcutSettingsProps) {
  const [editingAction, setEditingAction] = useState<ShortcutAction | null>(null);
  const [draft, setDraft] = useState<KeyboardShortcut | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const currentPlatform = platform ?? (typeof navigator === "undefined" ? "" : navigator.platform);

  const beginRecording = (action: ShortcutAction): void => {
    setEditingAction(action);
    setDraft(null);
    setHasDraft(false);
    setFeedback(null);
  };

  const handleKeyDown = (action: ShortcutAction, event: React.KeyboardEvent): void => {
    if (editingAction !== action) return;
    event.preventDefault();
    event.stopPropagation();

    const result = resolveShortcutRecorderKey(event.nativeEvent);
    if (result.kind === "cancel") {
      setEditingAction(null);
      setDraft(null);
      setHasDraft(false);
      setFeedback(null);
      return;
    }
    if (result.kind === "ignore") return;
    if (result.kind === "invalid") {
      setDraft(null);
      setHasDraft(false);
      setFeedback({ action, message: "请同时按下 Command、Ctrl 或 Alt" });
      return;
    }
    setDraft(result.shortcut);
    setHasDraft(true);
    setFeedback(null);
  };

  const commitDraft = async (action: ShortcutAction): Promise<void> => {
    if (editingAction !== action) return;
    setEditingAction(null);
    if (!hasDraft) return;

    const conflict = findShortcutConflict(action, draft, settings);
    if (conflict) {
      setFeedback({ action, message: `与“${ACTION_LABELS[conflict]}”快捷键冲突` });
      return;
    }

    try {
      await onSave(action, draft);
      setFeedback(null);
    } catch {
      setFeedback({ action, message: "保存失败，请重试" });
    } finally {
      setDraft(null);
      setHasDraft(false);
    }
  };

  const displayValue = (action: ShortcutAction): string => {
    if (loading) return "加载中…";
    if (editingAction === action) {
      if (!hasDraft) return "请按下快捷键…";
      return draft ? formatKeyboardShortcut(draft, currentPlatform) : "点击外部确认清除";
    }
    return settings[action]
      ? formatKeyboardShortcut(settings[action], currentPlatform)
      : "点击设置";
  };

  return (
    <section className="shortcut-settings rv" aria-labelledby="shortcut-settings-title">
      <div className="settings-section-title" id="shortcut-settings-title">快捷键设置</div>
      <div className="shortcut-settings-card">
        <div className="shortcut-options">
          {ACTIONS.map(action => (
            <div className="shortcut-option" key={action}>
              <span className="shortcut-option-label">{ACTION_LABELS[action]}</span>
              <button
                type="button"
                className={`shortcut-recorder ${editingAction === action ? "recording" : ""}`}
                data-shortcut-action={action}
                aria-label={`设置${ACTION_LABELS[action]}快捷键`}
                aria-pressed={editingAction === action}
                disabled={loading}
                onClick={() => beginRecording(action)}
                onKeyDown={event => handleKeyDown(action, event)}
                onBlur={() => { void commitDraft(action); }}
              >
                {displayValue(action)}
              </button>
              {feedback?.action === action && (
                <span className="shortcut-feedback" role="alert">{feedback.message}</span>
              )}
            </div>
          ))}
        </div>
        <p className="shortcut-settings-help">
          先悬停生词显示浮层，再使用快捷键。部分浏览器或系统保留组合可能不可用。
        </p>
      </div>
    </section>
  );
}
