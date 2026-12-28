// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FabricObject } from "fabric";
import { checkDesignHealth } from "@/components/editor/health-check";
import { rect, text } from "@/lib/design/builders";
import { blankDoc, type SerializedObject } from "@/lib/design/types";

const frame = { ...rect(20, 20, 200, 50, "#fff"), posterFieldId: "first", id: "box" };
const title = { ...text(30, 24, 180, "Title", { fontSize: 30, fontFamily: "serif" }), name: "Heading" };
let ink = 0.06;
beforeEach(() => {
  // jsdom has no rasterizer. Keep real Fabric transforms and mock only painted pixels.
  ink = 0.06;
  vi.spyOn(FabricObject.prototype, "render").mockImplementation(() => {});
  const noop = () => {};
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({
    font: "", measureText: (v: string) => ({ width: v.length * 10 }),
    clearRect: noop, save: noop, restore: noop, translate: noop, scale: noop,
    transform: noop, beginPath: noop, rect: noop, clip: noop,
    getImageData: () => ({ data: new Uint8ClampedArray(96 * 96 * 4).fill(255, 0, Math.floor(96 * 96 * 4 * ink)) }),
  }) as unknown as CanvasRenderingContext2D);
});
afterEach(() => vi.restoreAllMocks());

async function warnings(objects: SerializedObject[], next: SerializedObject[] = [], active = true) {
  const doc = blankDoc(400, 300);
  doc.posterFields = [{ id: "first", label: "First name", kind: "text", required: true, showOnPoster: active, options: [] }];
  doc.pages[0].objects = objects;
  doc.pages.push({ ...doc.pages[0], id: "next", objects: next });
  return (await checkDesignHealth(doc, [0, 1])).filter(i => i.kind === "field-overlap");
}

it("reports the input once even when display text uses the same variable", async () => {
  const display = { ...title, posterFieldId: "first", showValue: true };
  expect(await warnings([], [frame, display, title])).toMatchObject([
    { page: 1, objectId: "box", label: "First name", message: expect.stringContaining("Heading") },
  ]);
});
it("ignores lower, invisible, faint, barely touching and other-page titles", async () => {
  expect(await warnings([title, frame, { ...title, visible: false }, { ...title, opacity: 0.05 },
    { ...title, left: 305 }], [title])).toEqual([]);
});
it("ignores inactive inputs and unrelated decorative pairs", async () => {
  expect(await warnings([frame, title], [], false)).toEqual([]);
  expect(await warnings([{ ...frame, showValue: true }, title])).toEqual([]);
  expect(await warnings([{ ...frame, posterFieldId: undefined }, title])).toEqual([]);
});
it("rejects empty paint and uses the rotated field axes", async () => {
  ink = 0;
  expect(await warnings([frame, title])).toEqual([]);
  ink = 1;
  expect(await warnings([{ ...frame, angle: 90 }, rect(20, 20, 40, 50, "#111")])).toEqual([]);
  expect(await warnings([{ ...frame, angle: 90 }, rect(100, 30, 40, 100, "#111")])).toHaveLength(1);
});

it("respects grouped artwork, hidden parents and a bound group's own children", async () => {
  ink = 1;
  const group = { type: "Group", width: 200, height: 50, left: 120, top: 45, angle: 5,
    objects: [rect(-100, -25, 200, 50, "#111")] };
  expect(await warnings([frame, group])).toHaveLength(1);
  expect(await warnings([frame, { ...group, visible: false }])).toEqual([]);
  expect(await warnings([{ ...group, posterFieldId: "first" }])).toEqual([]);
});