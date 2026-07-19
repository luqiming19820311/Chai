import { describe, expect, it } from "vitest";
import { getLocalDateKey } from "../shared/local-date.ts";

describe("getLocalDateKey", () => {
  it("uses the local calendar day instead of the UTC day", () => {
    const localMidnight = new Date(2026, 6, 19, 0, 30, 0);

    expect(getLocalDateKey(localMidnight)).toBe("2026-07-19");
  });
});
