import { describe, it, expect } from "vitest";
import { hasPageTransitions, PAGE_TRANSITIONS, transitionForPages } from "@/lib/design/page-transitions";
import { parseDesignDoc, type PageData } from "@/lib/design/types";

const page = (id: string, transitionFrom?: PageData["transitionFrom"]): PageData => ({
  id, transitionFrom, background: "#ffffff", objects: [],
});

describe("page transitions", () => {
  const first = page("p1");
  const second = page("p2", { pageId: first.id, kind: "slide" });
  const third = page("p3", { pageId: second.id, kind: "none" });
  it("uses the same pair effect for forward and backward", () => {
    expect(transitionForPages([first, second, third], 0, 1)).toBe("slide");
    expect(transitionForPages([first, second, third], 1, 0)).toBe("slide");
  });
  it("does not apply saved effects to non-adjacent jumps or new pairs", () => {
    expect(transitionForPages([first, second, third], 0, 2)).toBeUndefined();
    expect(hasPageTransitions([first, third, second])).toBe(false);
  });
  it("preserves an explicit none separately from a missing effect", () => {
    expect(transitionForPages([first, second, third], 2, 1)).toBe("none");
    expect(transitionForPages([first, page("p4")], 0, 1)).toBeUndefined();
  });
  it("round-trips every picker option while remaining compatible with old documents", () => {
    const doc = { version: 1, width: 600, height: 800, pages: [first, page("p4")] };
    expect(parseDesignDoc(doc).ok).toBe(true);
    for (const {kind} of PAGE_TRANSITIONS) {
      const result = parseDesignDoc({ ...doc, pages: [first, page("p2", {pageId: first.id, kind})] });
      expect(result.ok && transitionForPages(result.value.pages, 0, 1)).toBe(kind);
    }
    expect(parseDesignDoc({ ...doc, pages: [first, {...second, transitionFrom: {pageId:"p1", kind:"fake"}}] }).ok).toBe(false);
  });
});
