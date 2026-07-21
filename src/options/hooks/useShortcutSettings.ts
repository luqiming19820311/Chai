import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_TOOLTIP_SHORTCUTS,
  bindTooltipShortcutSettings,
  type KeyboardShortcut,
  type ShortcutAction,
  type TooltipShortcutSettings,
  type TooltipShortcutSettingsBinding,
} from "../../shared/keyboard-shortcuts.ts";

export function useShortcutSettings() {
  const [settings, setSettings] = useState<TooltipShortcutSettings>(DEFAULT_TOOLTIP_SHORTCUTS);
  const [loading, setLoading] = useState(true);
  const bindingRef = useRef<TooltipShortcutSettingsBinding | null>(null);

  useEffect(() => {
    let cancelled = false;

    bindTooltipShortcutSettings({
      onChange: nextSettings => {
        if (!cancelled) setSettings(nextSettings);
      },
    }).then(binding => {
      if (cancelled) {
        binding.dispose();
        return;
      }
      bindingRef.current = binding;
      setLoading(false);
    });

    return () => {
      cancelled = true;
      bindingRef.current?.dispose();
      bindingRef.current = null;
    };
  }, []);

  const saveShortcut = useCallback(async (
    action: ShortcutAction,
    shortcut: KeyboardShortcut | null,
  ) => {
    if (!bindingRef.current) throw new Error("快捷键设置尚未加载");
    await bindingRef.current.setShortcut(action, shortcut);
  }, []);

  return { settings, loading, saveShortcut };
}
