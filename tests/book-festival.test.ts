import { describe, expect, it } from "vitest";
import { applyFestivalResult, createFestivalEditorDocument, festivalChoicesFromEntries, FESTIVAL_QUESTIONS, makeFestivalResult } from "@/lib/design/book-festival";
import { designDocSchema, findUnsafeObject } from "@/lib/design/types";

const first = { style: "minimal", color: "purple", image: "book", layout: "top" };

describe("book festival interactive prototype", () => {
  it("yields 24 unique designs and stable result IDs from all valid combinations", () => {
    const ids = new Set<string>();
    const designs = new Set<string>();
    for (const style of FESTIVAL_QUESTIONS[0].options)
      for (const color of FESTIVAL_QUESTIONS[1].options)
        for (const image of FESTIVAL_QUESTIONS[2].options)
          for (const layout of FESTIVAL_QUESTIONS[3].options) {
            const choices = { style: style.id, color: color.id, image: image.id, layout: layout.id };
            const result = makeFestivalResult(choices)!;
            ids.add(result.data.result_id);
            designs.add(JSON.stringify(result.doc));
            expect(result.data.answers).toEqual(choices);
            expect(designDocSchema.safeParse(result.doc).success).toBe(true);
            expect(findUnsafeObject(result.doc.pages[0].objects)).toBeNull();
            expect(makeFestivalResult(choices)).toEqual(result);
          }
    expect(ids.size).toBe(24);
    expect(designs.size).toBe(24);
    expect([...ids][0]).toBe("r01");
    expect([...ids][23]).toBe("r24");
  });

  it("uses the saved editable canvas and resolves every choice combination without rewriting its layers", () => {
    const doc = createFestivalEditorDocument();
    expect(designDocSchema.safeParse(doc).success).toBe(true);
    expect(doc.pages).toHaveLength(5);
    const title = doc.pages[4].objects.find((item) => item.festivalPart === "headline")!;
    title.text = "Edited heading";
    title.left = 430;
    const rendered = new Set<string>();
    for (let style = 0; style < 3; style++) for (let color = 0; color < 2; color++)
      for (let image = 0; image < 2; image++) for (let layout = 0; layout < 2; layout++) {
        const entries = Object.fromEntries(doc.bookFestival!.questionIds.map((id, i) => [
          id, doc.posterFields!.find((field) => field.id === id)!.options[[style, color, image, layout][i]],
        ]));
        const choices = festivalChoicesFromEntries(doc, entries)!;
        const live = applyFestivalResult(doc, choices);
        const heading = live.pages[4].objects.find((item) => item.festivalPart === "headline")!;
        expect(heading.text).toBe("Edited heading");
        expect(heading.left).toBe(430);
        expect(live.pages[0]).toBe(doc.pages[0]);
        rendered.add(JSON.stringify(live.pages[4]));
      }
    expect(festivalChoicesFromEntries(doc, {})).toBeNull();
    expect(rendered.size).toBe(24);
    expect(title.top).toBeLessThan(400);
  });

  it("requires complete known answers", () => {
    expect(makeFestivalResult({ ...first, layout: undefined })).toBeNull();
    expect(makeFestivalResult({ ...first, image: "other" })).toBeNull();
  });

  it("only changes paint when changing the color", () => {
    function ignorePaint(choices: typeof first) {
      const page = makeFestivalResult(choices)!.doc.pages[0];
      return page.objects.map((object) => Object.fromEntries(Object.entries(object).filter(([key]) => !["fill", "stroke"].includes(key))));
    }
    const green = { ...first, color: "green" };
    expect(ignorePaint(first)).toEqual(ignorePaint(green));
    expect(makeFestivalResult(first)?.doc.pages[0].background).not.toEqual(makeFestivalResult(green)?.doc.pages[0].background);
  });
});
