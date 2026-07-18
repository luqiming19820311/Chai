import { useCallback, useEffect, useRef, useState } from "react";
import {
  bindAppearance,
  type AppearanceBinding,
  type AppearancePreference,
} from "../../shared/appearance.ts";

export function useAppearance() {
  const [preference, setPreferenceState] = useState<AppearancePreference>("system");
  const bindingRef = useRef<AppearanceBinding | null>(null);
  const pendingRef = useRef<AppearancePreference | null>(null);

  useEffect(() => {
    let cancelled = false;

    bindAppearance({
      onPreferenceChange: (nextPreference) => {
        if (!cancelled) setPreferenceState(nextPreference);
      },
    }).then(async (binding) => {
      if (cancelled) {
        binding.dispose();
        return;
      }
      bindingRef.current = binding;
      if (pendingRef.current) {
        const pending = pendingRef.current;
        pendingRef.current = null;
        await binding.setPreference(pending);
      }
    });

    return () => {
      cancelled = true;
      bindingRef.current?.dispose();
      bindingRef.current = null;
    };
  }, []);

  const setPreference = useCallback(async (nextPreference: AppearancePreference) => {
    setPreferenceState(nextPreference);
    if (bindingRef.current) {
      await bindingRef.current.setPreference(nextPreference);
    } else {
      pendingRef.current = nextPreference;
    }
  }, []);

  return { preference, setPreference };
}
