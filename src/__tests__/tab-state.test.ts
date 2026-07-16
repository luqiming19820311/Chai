import { describe, expect, it } from "vitest";
import { resolveTabState, transitionTabState } from "../background/tab-state.ts";

describe("tab state", () => {
  it("gives a disabled site priority over a stale paused flag", () => {
    expect(resolveTabState(true, false, true)).toBe("disabled");
  });

  it("gives the global switch priority over site and page state", () => {
    expect(resolveTabState(false, true, false)).toBe("disabled");
    expect(resolveTabState(false, true, true)).toBe("disabled");
  });

  it("restores a re-enabled site to active instead of stale paused", () => {
    const disabled = transitionTabState("paused", "disable");
    expect(disabled).toBe("disabled");
    expect(transitionTabState(disabled, "enable")).toBe("active");
  });

  it("handles normal pause and resume transitions", () => {
    expect(transitionTabState("active", "pause")).toBe("paused");
    expect(transitionTabState("paused", "resume")).toBe("active");
  });
});
