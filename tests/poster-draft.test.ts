import { describe, expect, it } from "vitest";
import { draftToPoster, fromStarter, posterDraftSchema } from "@/lib/design/poster-draft";
import { parseDesignDoc } from "@/lib/design/types";

describe("dashboard poster assistant", () => {
  it("creates an editable responsive poster with Persian content", () => {
    const draft = fromStarter("  چرخهٔ آب  ");
    const doc = draftToPoster(draft);
    expect(draft.headline).toBe("چرخهٔ آب");
    expect(parseDesignDoc(doc).ok).toBe(true);
    expect(doc.pages[0].objects).toEqual(expect.arrayContaining([expect.objectContaining({ type: "Textbox", text: "چرخهٔ آب", direction: "rtl" })]));
  });
  it("rejects malformed or oversized model output", () => {
    expect(posterDraftSchema.safeParse({ headline: "درس", subtitle: "تمرین", theme: "bad" }).success).toBe(false);
    expect(posterDraftSchema.safeParse({ headline: "آ".repeat(57), subtitle: "تمرین", theme: "green" }).success).toBe(false);
  });
});
