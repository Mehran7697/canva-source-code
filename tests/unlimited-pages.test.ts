import { describe, expect, it } from "vitest";
import { parseDesignDoc } from "@/lib/design/types";
import { commentSchema, createDesignSchema, patchDesignSchema } from "@/lib/server/schemas";

const doc = {
  version: 1 as const, width: 600, height: 800,
  pages: Array.from({ length: 250 }, (_, i) => ({ id: `p-${i}`, background: "#ffffff", objects: [] })),
};

describe("large multi-page designs", () => {
  it("creates, saves and reloads a design above the previous 100-page cap", () => {
    expect(createDesignSchema.parse({ title: "Many pages", doc }).doc.pages).toHaveLength(250);
    const saved = patchDesignSchema.parse({ baseRevision: 4, doc });
    expect(saved.doc?.pages.at(-1)?.id).toBe("p-249");
    const reloaded = parseDesignDoc(JSON.parse(JSON.stringify(saved.doc)));
    expect(reloaded.ok && reloaded.value.pages).toEqual(doc.pages);
  });

  it("still requires a page and allows comments on later pages", () => {
    expect(parseDesignDoc({ ...doc, pages: [] }).ok).toBe(false);
    const comment = { authorName: "Tester", body: "A late page", pageIndex: 249 };
    expect(commentSchema.safeParse(comment).success).toBe(true);
    expect(commentSchema.safeParse({ ...comment, pageIndex: -1 }).success).toBe(false);
  });
});
