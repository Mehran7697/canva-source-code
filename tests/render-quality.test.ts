import { describe, it, expect } from "vitest";
import { editorRenderDensity, EXTRA_RENDER_PIXEL_BUDGET } from "@/lib/design/render-quality";

describe("adaptive canvas density", () => {
  it("renders a fitted 233×311 canvas at three times resolution without changing logical size", () => {
    const density = editorRenderDensity(233, 311, 1.25);
    expect(density).toBe(3);
    expect([233 * density, 311 * density]).toEqual([699, 933]);
  });
  it("reduces extra supersampling as the zoomed canvas grows", () => {
    const w=900,h=1200,d=editorRenderDensity(w,h,1.25);
    expect(d).toBeGreaterThan(1.25);
    expect(w*h*d*d).toBeLessThanOrEqual(EXTRA_RENDER_PIXEL_BUDGET);
    expect(editorRenderDensity(1800,2400,1.25)).toBe(1.25);
  });
  it("preserves native high-DPI resolution rather than degrading it", () => {
    expect(editorRenderDensity(1000,1000,3)).toBe(3);
    expect(editorRenderDensity(600,800,4)).toBe(4);
  });
  it("does not add supersampling to oversized or invalid dimensions", () => {
    expect(editorRenderDensity(5000,3000,1)).toBe(1);
    expect(editorRenderDensity(0,0,1.25)).toBe(1.25);
    expect(editorRenderDensity(NaN,100,1)).toBe(1);
  });
});