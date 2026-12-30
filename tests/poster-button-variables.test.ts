import { describe, expect, it, vi } from "vitest";
import { Group, Rect } from "fabric";
import { EditorEngine } from "@/components/editor/engine";
import { boundPosterButton, destination, hasNavigation, isPosterShare, isPosterButtonAction, isPosterUtilityAction, posterInvitationUrl } from "@/lib/design/navigation";
import { buttonFrameWithColors, canBindPosterField, makePersonalizedPoster } from "@/lib/design/poster-fields";
import { parseDesignDoc, type DesignDoc, type PosterField } from "@/lib/design/types";

const button: PosterField = { id: "c78061aa-9023-4f85-8625-6967ef1473fa", label: "Entry action", kind: "button",
  required: false, showOnPoster: true, options: [], button: { caption: "شروع", target: "result", validate: true, color: "#FFDC76", ink: "#25123A" } };
const name: PosterField = { id: "0aa105a6-6b13-46a1-b8aa-bbae51b7998c", label: "Name", kind: "text",
  required: true, showOnPoster: true, options: [] };
const doc: DesignDoc = { version: 1, width: 400, height: 600, posterLayout: "responsive", posterFields: [button, name], pages: [
  { id: "start", background: "#fff", objects: [{ type: "Rect", posterFieldId: button.id }, { type: "Textbox", posterFieldId: name.id }] },
  { id: "result", background: "#fff", objects: [{ type: "Textbox", posterFieldId: name.id, showValue: true }] },
] };

describe("named poster button variables", () => {
  it("uses a clean viewer for poster presets and custom poster forms, without changing ordinary share links", () => {
    const plain = { ...doc, width: 1080, height: 1080, posterFields: undefined, posterLayout: undefined,
      pages: [{ id: "plain", background: "#ffffff", objects: [] }] } as const;
    const standard: DesignDoc = { ...plain, pages: [...plain.pages].map((page) => ({ ...page, objects: [] })) };
    expect(isPosterShare(standard)).toBe(false);
    expect(isPosterShare({ ...standard, width: 1800, height: 2400 })).toBe(true);
    expect(isPosterShare({ ...standard, posterFields: [name] })).toBe(true);
    expect(isPosterShare({ ...standard, posterLayout: "responsive" })).toBe(true);
  });

  it("uses the named definition for a compatible frame and resolves its destination", () => {
    const fields = new Map([[button.id, button]]);
    expect(parseDesignDoc(doc).ok).toBe(true);
    expect(boundPosterButton(doc.pages[0].objects[0], fields)).toEqual(button.button);
    expect(boundPosterButton({ type: "Textbox", posterFieldId: button.id }, fields)).toEqual(button.button);
    expect(boundPosterButton({ type: "activeSelection", posterFieldId: button.id }, fields)).toBeUndefined();
    expect(canBindPosterField("button", "Group")).toBe(true);
    expect(canBindPosterField("photo", "Group")).toBe(true);
    expect(hasNavigation(doc)).toBe(true);
    expect(destination(doc, 0, button.button!.target)).toBe(1);
  });

  it("recolors saved button frames while preserving unrelated art", () => {
    const rect = { type: "Rect", posterFieldId: button.id, fill: "#fff" };
    const art = { type: "rect", fill: "#123456" };
    const layer = { type: "Group", posterFieldId: button.id, objects: [
      { type: "Rect", name: "__posterButtonBackground", fill: "#fff" },
      { type: "Textbox", name: "__posterButtonCaption", fill: "#fff" }, art,
    ] };
    expect(buttonFrameWithColors(rect, button).fill).toBe("#FFDC76");
    expect(buttonFrameWithColors(layer, button).objects).toEqual([
      { type: "Rect", name: "__posterButtonBackground", fill: "#FFDC76" },
      { type: "Textbox", name: "__posterButtonCaption", fill: "#25123A" }, art,
    ]);
    expect(buttonFrameWithColors(art, button)).toBe(art);
  });

  it.each(["share", "invite"])("accepts %s as a button action without navigating or leaking visitor URL data", (target) => {
    const field = { ...button, button: { ...button.button!, target } };
    expect(isPosterButtonAction(target)).toBe(true);
    expect(isPosterUtilityAction(target)).toBe(true);
    expect(destination(doc, 0, target)).toBeUndefined();
    expect(parseDesignDoc({ ...doc, posterFields: [field, name] }).ok).toBe(true);
    expect(posterInvitationUrl("https://poster.test/s/example/create?name=someone#page2")).toBe("https://poster.test/s/example");
  });

  it("uses the saved purple Back frame despite the old gold variable", () => {
    const back = { ...button, label: "قبلی", button: { ...button.button!, caption: "قبلی", target: "previous" } };
    const fields = new Map([[back.id, back]]);
    const savedFrame = { type: "Group", posterFieldId: back.id, objects: [
      { type: "Rect", name: "__posterButtonBackground", fill: "#6d28d9" },
      { type: "Textbox", name: "__posterButtonCaption", fill: "#6d28d9" },
    ] };
    expect(boundPosterButton(savedFrame, fields)).toMatchObject({ color: "#6d28d9", ink: "#25123A", target: "previous" });
    expect(boundPosterButton({ ...savedFrame, objects: [{ type: "Rect", fill: "#6d28d9" }] }, fields)?.color).toBe("#FFDC76");
  });

  it("uses the toolbar background in the saved document loaded by the shared viewer", () => {
    const background = new Rect({ width: 100, height: 40, fill: "#FFDC76" });
    background.name = "__posterButtonBackground";
    const caption = new Rect({ width: 60, height: 15, fill: "#25123A" });
    caption.name = "__posterButtonCaption";
    const frame = new Group([background, caption]);
    frame.posterFieldId = button.id;
    const commit = vi.fn();
    const engine = Object.assign(Object.create(EditorEngine.prototype), {
      canvas: { getActiveObjects: () => [frame], getObjects: () => [frame], toObject: () => ({ objects: [frame.toObject(["posterFieldId"])] }), requestRenderAll: vi.fn() },
      pages: doc.pages, active: 0, width: doc.width, height: doc.height, posterFields: [button, name], commit,
    }) as EditorEngine;
    engine.updateSelection({ fill: "#a3f" });
    const parsed = parseDesignDoc(engine.toDoc());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(boundPosterButton(parsed.value.pages[0].objects[0], new Map(parsed.value.posterFields?.map((field) => [field.id, field])))?.color).toBe("#aa33ff");
    expect(background.fill).toBe("#aa33ff");
    expect(caption.fill).toBe("#25123A");
    expect(commit).toHaveBeenCalledOnce();
  });

  it("binds the intended unlocked group after canvas focus is lost", () => {
    const group = new Group([new Rect({ width: 120, height: 40 })]);
    group.id = "unlocked-group";
    const other = new Rect({ width: 60, height: 20 });
    other.id = "other";
    const commit = vi.fn();
    const getActiveObject = vi.fn().mockReturnValue(undefined);
    const engine = Object.assign(Object.create(EditorEngine.prototype), {
      canvas: { getActiveObject, getObjects: () => [group, other], requestRenderAll: vi.fn() },
      pages: doc.pages, active: 0, posterFields: [name], commit,
    }) as EditorEngine;

    expect(engine.bindPosterField(group.id, name.id, true, "start")).toBeUndefined();
    expect(group).toMatchObject({ posterFieldId: name.id, showValue: true });
    expect(other.posterFieldId).toBeUndefined();
    expect(commit).toHaveBeenCalledOnce();

    getActiveObject.mockReturnValue(other);
    expect(engine.bindPosterField(group.id, null, false, "start")).toContain("عوض");
    expect(group.posterFieldId).toBe(name.id);
  });

  it("distinguishes a genuine lock from a stale or hidden variable", () => {
    const layer = new Rect({ width: 80, height: 50 });
    layer.id = "locked";
    layer.locked = true;
    const commit = vi.fn();
    const engine = Object.assign(Object.create(EditorEngine.prototype), {
      canvas: { getActiveObject: () => layer, getObjects: () => [layer] },
      pages: doc.pages, active: 0, posterFields: [{ ...name, showOnPoster: false }], commit,
    }) as EditorEngine;

    expect(engine.bindPosterField(layer.id, name.id, false, "result")).toContain("صفحه");
    expect(engine.bindPosterField(layer.id, name.id, false, "start")).toContain("قفل");
    layer.locked = false;
    expect(engine.bindPosterField(layer.id, name.id, false, "start")).toContain("نمایش روی پوستر");
    expect(engine.bindPosterField(layer.id, "removed", false, "start")).toContain("وجود ندارد");
    expect(commit).not.toHaveBeenCalled();
  });

  it("does not start a flow until the variable is bound and preserves legacy actions", () => {
    expect(hasNavigation({ ...doc, pages: [{ ...doc.pages[0], objects: [] }] })).toBe(false);
    expect(hasNavigation({ ...doc, pages: [{ ...doc.pages[0], objects: [{ type: "Textbox", clickTarget: "next" }] }] })).toBe(true);
  });

  it("validates the button definition but never treats it as an audience input", async () => {
    expect(parseDesignDoc({ ...doc, posterFields: [{ ...button, required: true }] }).ok).toBe(false);
    expect(parseDesignDoc({ ...doc, posterFields: [{ ...button, button: undefined }] }).ok).toBe(false);
    const form = new FormData();
    form.set(name.id, "مهران");
    const result = await makePersonalizedPoster(doc, form);
    expect(result.pages[0].objects[0]).toMatchObject({ type: "Rect", posterFieldId: button.id });
    expect(result.pages[1].objects[0]).toMatchObject({ text: "مهران" });
  });
});
