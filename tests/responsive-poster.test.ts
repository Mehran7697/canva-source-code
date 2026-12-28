import { describe, expect, it } from "vitest";
import { createPosterLayout, posterAtViewport } from "@/lib/design/responsive-poster";
import { posterPageDownload, posterPhotoBounds } from "@/lib/design/poster-fields";
import { parseDesignDoc, type DesignDoc, type PageData } from "@/lib/design/types";

const page: PageData = {
  id: "p1",
  background: { type: "linear", angle: 90, stops: [{ offset: 0, color: "#31176c" }, { offset: 1, color: "#834acb" }] },
  objects: [
    { type: "image", width: 400, height: 600, left: 200, top: 300, originX: "center", originY: "center" },
    { type: "textbox", width: 180, height: 40, left: 10, top: 100, originX: "left", originY: "top",
      scaleX: 1.15, scaleY: 1, posterFieldId: "name", showValue: true },
    { type: "group", left: 200, top: 520, scaleX: 1, scaleY: 1, objects: [
      { type: "textbox", left: -40, top: -12, text: "ادامه", clickTarget: "next", checkInputs: true },
    ] },
  ],
};

describe("responsive shared posters", () => {
  it.each([[320, 568], [390, 844], [430, 932], [844, 390]])(
    "fills %i × %i with uniform foreground scaling and intact template bindings", (width, height) => {
      const layout = createPosterLayout(400, 600, width, height);
      const { objects: [background, text, group] } = layout.reflow(page);
      const s = Math.min(width / 400, height / 600);
      expect([layout.width, layout.height]).toEqual([width, height]);
      expect([background.left, background.top]).toEqual([width / 2, height / 2]);
      expect(background.scaleX).toBe(background.scaleY);
      expect(400 * Number(background.scaleX)).toBeGreaterThanOrEqual(width - 1e-8);
      expect(600 * Number(background.scaleY)).toBeGreaterThanOrEqual(height - 1e-8);
      expect(text.scaleX).toBeCloseTo(1.15 * s);
      expect(text.scaleY).toBeCloseTo(s);
      expect(Number(text.left) + 180 * Number(text.scaleX)).toBeLessThan(width);
      expect(Number(text.top) + 40 * Number(text.scaleY)).toBeLessThan(height);
      expect(text).toMatchObject({ posterFieldId: "name", showValue: true });
      expect(group.objects).toEqual(page.objects[2].objects);
      expect(Number(group.top)).toBeLessThan(height);
      expect(page.objects[1]).toMatchObject({ left: 10, top: 100, scaleX: 1.15, scaleY: 1 });
    },
  );

  it("only covers with the lowest full-bleed background and preserves design gradients", () => {
    const sample = { ...page, objects: [{ type: "rect", left: 12, top: 12, width: 50, height: 50 }, ...page.objects] };
    const result = createPosterLayout(400, 600, 390, 844).reflow(sample);
    expect(result.background).toEqual(page.background);
    expect(result.objects[1].scaleY).toBeCloseTo(390 / 400);
  });

  it("keeps the mode optional for older docs and persists new settings", () => {
    const base = { version: 1, width: 400, height: 600, pages: [{ ...page, objects: [] }] };
    expect(parseDesignDoc(base)).toMatchObject({ ok: true, value: base });
    expect(parseDesignDoc({ ...base, posterLayout: "responsive" })).toMatchObject({ ok: true, value: { posterLayout: "responsive" } });
    expect(parseDesignDoc({ ...base, posterLayout: "invented" }).ok).toBe(false);
  });
});

describe("responsive poster exports", () => {
  const doc: DesignDoc = { version: 1, width: 400, height: 600, pages: [page] };
  it.each([[390, 844], [430, 932], [844, 390]])(
    "preserves the displayed geometry at %i by %i without exporting controls",
    (width, height) => {
      const expected = createPosterLayout(doc.width, doc.height, width, height).reflow(page);
      const output = posterPageDownload(posterAtViewport(doc, { width, height }), 0);
      expect([output.width, output.height]).toEqual([width, height]);
      expect(output.pages[0].objects).toHaveLength(2);
      for (const [index, layer] of output.pages[0].objects.entries()) {
        for (const prop of ["left", "top", "scaleX", "scaleY"]) {
          expect(Number(layer[prop])).toBeCloseTo(Number(expected.objects[index][prop]));
        }
      }
      expect(doc.pages[0].objects).toHaveLength(3);
    },
  );

  it("renders 2× directly with the same framing instead of resizing the 1× image", () => {
    const frame = { width: 393.6, height: 852.3 };
    const normal = posterAtViewport(doc, frame);
    const sharp = posterAtViewport(doc, frame, 2);
    expect([normal.width, normal.height, sharp.width, sharp.height]).toEqual([394, 852, 788, 1704]);
    for (const [index, layer] of normal.pages[0].objects.entries()) {
      for (const prop of ["left", "top", "scaleX", "scaleY"]) {
        expect(Number(sharp.pages[0].objects[index][prop])).toBeCloseTo(Number(layer[prop]) * 2);
      }
    }
  });

  it("uses the measured pixel dimensions even if the aspect ratio already matches", () => {
    expect(posterAtViewport(doc, { width: 380, height: 570 })).toMatchObject({ width: 380, height: 570 });
    expect(posterAtViewport(doc, { width: 411.2, height: 616.4 })).toMatchObject({ width: 411, height: 616 });
  });

  it("uses the authored dimensions when no valid frame is measured", () => {
    expect(posterAtViewport(doc, { width: 0, height: 0 })).toBe(doc);
    expect(posterAtViewport(doc)).toBe(doc);
  });

  it.each([
    [1600, 900, { x: 0, y: 183.75, width: 840, height: 472.5 }],
    [900, 1600, { x: 183.75, y: 0, width: 472.5, height: 840 }],
    [840, 840, { x: 0, y: 0, width: 840, height: 840 }],
  ])("fits a %i by %i photo without zoom or stretching", (width, height, bounds) => {
    expect(posterPhotoBounds(840, 840, width, height)).toEqual(bounds);
  });
});
