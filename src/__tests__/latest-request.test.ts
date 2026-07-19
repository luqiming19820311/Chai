import { describe, expect, it, vi } from "vitest";
import { LatestRequest } from "../background/latest-request.ts";

describe("LatestRequest", () => {
  it("新分析开始时会中止同一页面的旧分析", async () => {
    const requests = new LatestRequest();
    let firstSignal: AbortSignal | undefined;
    const first = requests.run("tab-7", signal => {
      firstSignal = signal;
      return new Promise<string>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    });

    const second = requests.run("tab-7", async signal => {
      expect(signal.aborted).toBe(false);
      return "latest";
    });

    await expect(first).rejects.toMatchObject({ name: "AbortError" });
    await expect(second).resolves.toBe("latest");
    expect(firstSignal?.aborted).toBe(true);
  });

  it("不同页面的分析互不影响", async () => {
    const requests = new LatestRequest();
    const abortSpy = vi.fn();
    const first = requests.run("tab-1", signal => new Promise<string>(resolve => {
      signal.addEventListener("abort", abortSpy);
      setTimeout(() => resolve("first"), 0);
    }));

    await expect(requests.run("tab-2", async () => "second")).resolves.toBe("second");
    await expect(first).resolves.toBe("first");
    expect(abortSpy).not.toHaveBeenCalled();
  });
});
