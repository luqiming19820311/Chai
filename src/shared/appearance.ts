export const APPEARANCE_STORAGE_KEY = "appearance";

export type AppearancePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export interface ThemeTarget {
  dataset: Record<string, string | undefined>;
  style: { colorScheme: string };
}

export interface AppearanceStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export type StorageChangeListener = (
  changes: Record<string, { newValue?: unknown }>,
  areaName: string,
) => void;

export interface StorageChangesLike {
  addListener(listener: StorageChangeListener): void;
  removeListener(listener: StorageChangeListener): void;
}

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

export interface AppearanceBinding {
  readonly preference: AppearancePreference;
  setPreference(preference: AppearancePreference): Promise<void>;
  dispose(): void;
}

export interface BindAppearanceOptions {
  target?: ThemeTarget;
  storage?: AppearanceStorage;
  storageChanges?: StorageChangesLike;
  media?: MediaQueryListLike;
  applyColorScheme?: boolean;
  onPreferenceChange?: (preference: AppearancePreference) => void;
}

export function normalizeAppearance(value: unknown): AppearancePreference {
  return value === "light" || value === "dark" || value === "system"
    ? value
    : "system";
}

export function resolveAppearance(
  preference: AppearancePreference,
  prefersDark: boolean,
): ResolvedTheme {
  return preference === "system"
    ? (prefersDark ? "dark" : "light")
    : preference;
}

export async function bindAppearance(
  options: BindAppearanceOptions = {},
): Promise<AppearanceBinding> {
  const target = options.target ?? document.documentElement;
  const storage = options.storage ?? chrome.storage.sync;
  const storageChanges = options.storageChanges ?? chrome.storage.onChanged;
  const media = options.media ?? window.matchMedia("(prefers-color-scheme: dark)");
  let preference: AppearancePreference = "system";

  const apply = (): void => {
    const theme = resolveAppearance(preference, media.matches);
    target.dataset.baiTheme = theme;
    if (options.applyColorScheme !== false) target.style.colorScheme = theme;
  };

  const updatePreference = (value: unknown): void => {
    preference = normalizeAppearance(value);
    apply();
    options.onPreferenceChange?.(preference);
  };

  apply();

  try {
    const stored = await storage.get(APPEARANCE_STORAGE_KEY);
    updatePreference(stored[APPEARANCE_STORAGE_KEY]);
  } catch {
    updatePreference("system");
  }

  const handleStorageChange: StorageChangeListener = (changes, areaName) => {
    if (areaName !== "sync" || !(APPEARANCE_STORAGE_KEY in changes)) return;
    updatePreference(changes[APPEARANCE_STORAGE_KEY].newValue);
  };
  const handleSystemChange = (): void => {
    if (preference === "system") apply();
  };

  storageChanges.addListener(handleStorageChange);
  media.addEventListener("change", handleSystemChange);

  return {
    get preference() {
      return preference;
    },
    async setPreference(nextPreference) {
      updatePreference(nextPreference);
      try {
        await storage.set({ [APPEARANCE_STORAGE_KEY]: nextPreference });
      } catch {
        // 当前界面保留用户刚选择的主题；后续仍可再次保存。
      }
    },
    dispose() {
      storageChanges.removeListener(handleStorageChange);
      media.removeEventListener("change", handleSystemChange);
    },
  };
}
