import { describe, expect, it } from "vitest";
import { createPosterLayout } from "@/lib/design/responsive-poster";
import { parseDesignDoc, type PageData } from "@/lib/design/types";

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
