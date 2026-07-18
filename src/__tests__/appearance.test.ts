import { describe, expect, it } from "vitest";
import {
  APPEARANCE_STORAGE_KEY,
  bindAppearance,
  normalizeAppearance,
  resolveAppearance,
  type AppearanceStorage,
  type MediaQueryListLike,
  type StorageChangeListener,
  type StorageChangesLike,
  type ThemeTarget,
} from "../shared/appearance.ts";

class MemoryStorage implements AppearanceStorage {
  data: Record<string, unknown>;

  constructor(initial: Record<string, unknown> = {}) {
    this.data = { ...initial };
  }

  async get(key: string): Promise<Record<string, unknown>> {
    return key in this.data ? { [key]: this.data[key] } : {};
  }

  async set(items: Record<string, unknown>): Promise<void> {
    Object.assign(this.data, items);
  }
}

class MemoryChanges implements StorageChangesLike {
  listeners = new Set<StorageChangeListener>();

  addListener(listener: StorageChangeListener): void {
    this.listeners.add(listener);
  }

  removeListener(listener: StorageChangeListener): void {
    this.listeners.delete(listener);
  }

  emit(newValue: unknown, areaName = "sync"): void {
    const changes = { [APPEARANCE_STORAGE_KEY]: { newValue } };
    for (const listener of this.listeners) listener(changes, areaName);
  }
}

class MemoryMedia implements MediaQueryListLike {
  matches: boolean;
  listeners = new Set<() => void>();

  constructor(matches: boolean) {
    this.matches = matches;
  }

  addEventListener(_type: "change", listener: () => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: "change", listener: () => void): void {
    this.listeners.delete(listener);
  }

  setMatches(matches: boolean): void {
    this.matches = matches;
    for (const listener of this.listeners) listener();
  }
}

function createTarget(): ThemeTarget {
  return { dataset: {}, style: { colorScheme: "" } };
}

describe("appearance", () => {
  it("normalizes unknown preferences to system", () => {
    expect(normalizeAppearance("system")).toBe("system");
    expect(normalizeAppearance("light")).toBe("light");
    expect(normalizeAppearance("dark")).toBe("dark");
    expect(normalizeAppearance("sepia")).toBe("system");
    expect(normalizeAppearance(undefined)).toBe("system");
  });

  it("resolves forced and system preferences", () => {
    expect(resolveAppearance("system", false)).toBe("light");
    expect(resolveAppearance("system", true)).toBe("dark");
    expect(resolveAppearance("light", true)).toBe("light");
    expect(resolveAppearance("dark", false)).toBe("dark");
  });

  it("loads a stored preference and applies it", async () => {
    const target = createTarget();
    const binding = await bindAppearance({
      target,
      storage: new MemoryStorage({ appearance: "light" }),
      storageChanges: new MemoryChanges(),
      media: new MemoryMedia(true),
    });

    expect(binding.preference).toBe("light");
    expect(target.dataset.baiTheme).toBe("light");
    expect(target.style.colorScheme).toBe("light");
  });

  it("can avoid changing the host page color scheme", async () => {
    const target = createTarget();
    await bindAppearance({
      target,
      storage: new MemoryStorage({ appearance: "dark" }),
      storageChanges: new MemoryChanges(),
      media: new MemoryMedia(false),
      applyColorScheme: false,
    });

    expect(target.dataset.baiTheme).toBe("dark");
    expect(target.style.colorScheme).toBe("");
  });

  it("persists explicit changes and applies them immediately", async () => {
    const target = createTarget();
    const storage = new MemoryStorage();
    const binding = await bindAppearance({
      target,
      storage,
      storageChanges: new MemoryChanges(),
      media: new MemoryMedia(true),
    });

    await binding.setPreference("light");

    expect(storage.data.appearance).toBe("light");
    expect(binding.preference).toBe("light");
    expect(target.dataset.baiTheme).toBe("light");
  });

  it("synchronizes stored changes and follows system changes only in system mode", async () => {
    const target = createTarget();
    const changes = new MemoryChanges();
    const media = new MemoryMedia(false);
    const preferences: string[] = [];
    const binding = await bindAppearance({
      target,
      storage: new MemoryStorage(),
      storageChanges: changes,
      media,
      onPreferenceChange: preference => preferences.push(preference),
    });

    media.setMatches(true);
    expect(target.dataset.baiTheme).toBe("dark");

    changes.emit("light");
    expect(binding.preference).toBe("light");
    expect(target.dataset.baiTheme).toBe("light");

    media.setMatches(false);
    expect(target.dataset.baiTheme).toBe("light");

    changes.emit("system");
    expect(target.dataset.baiTheme).toBe("light");
    expect(preferences).toEqual(["system", "light", "system"]);
  });

  it("ignores non-sync changes and removes listeners on dispose", async () => {
    const target = createTarget();
    const changes = new MemoryChanges();
    const media = new MemoryMedia(false);
    const binding = await bindAppearance({
      target,
      storage: new MemoryStorage(),
      storageChanges: changes,
      media,
    });

    changes.emit("dark", "local");
    expect(binding.preference).toBe("system");

    binding.dispose();
    changes.emit("dark");
    media.setMatches(true);
    expect(binding.preference).toBe("system");
    expect(target.dataset.baiTheme).toBe("light");
  });
});
