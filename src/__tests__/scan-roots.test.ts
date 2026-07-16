import { describe, expect, it } from "vitest";
import { compactScanRoots } from "../content/scan-roots.ts";

interface FakeNode {
  name: string;
  parent?: FakeNode;
  contains(other: FakeNode): boolean;
}

function node(name: string, parent?: FakeNode): FakeNode {
  return {
    name,
    parent,
    contains(other) {
      let current: FakeNode | undefined = other;
      while (current) {
        if (current === this) return true;
        current = current.parent;
      }
      return false;
    },
  };
}

describe("compactScanRoots", () => {
  it("keeps unrelated mutation subtrees", () => {
    const left = node("left");
    const right = node("right");
    expect(compactScanRoots([left, right])).toEqual([left, right]);
  });

  it("drops descendants when an ancestor is already queued", () => {
    const article = node("article");
    const paragraph = node("paragraph", article);
    expect(compactScanRoots([paragraph, article, paragraph])).toEqual([article]);
  });
});
