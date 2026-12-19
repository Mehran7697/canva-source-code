import { describe, expect, it } from "vitest";
import { canBindPosterField, makePersonalizedPoster, personalizePoster, posterFrameSize, posterPageDownload, readPosterText } from "@/lib/design/poster-fields";
import type { DesignDoc, PosterField } from "@/lib/design/types";
import { findInlineFields } from "@/components/poster-page";
import { boundPosterButton, usesPosterButtonSkin } from "@/lib/design/navigation";

const name: PosterField = { id: "c78061aa-9023-4f85-8625-6967ef1473fa", label: "نام", kind: "text",
  options: [], required: true, showOnPoster: true };
const button: PosterField = { id: "3eb4a316-cd8d-4c0f-b779-86a23915155b", label: "Download", kind: "button",
  options: [], required: false, showOnPoster: true, button: { caption: "دانلود", target: "download", validate: true, color: "#FFDC76", ink: "#25123A" } };

describe("poster input restrictions", () => {
  it.each([
    ["fa", "مهران رضایی", "Mehran"],
    ["en", "Mary-Jane O’Neil", "مهران"],
    ["digits", "۰۱2٣", "123a"],
  ] as const)("enforces %s and preserves entered text", (textFormat, valid, invalid) => {
    expect(readPosterText({ ...name, textFormat }, valid)).toBe(valid);
    expect(() => readPosterText({ ...name, textFormat }, invalid)).toThrow();
  });

  it("removes unbound, ungrouped, and nested button art before rendering the personalized PNG", async () => {
    const background = { type: "Rect", name: "__posterButtonBackground", fill: "#6d28d9" };
    const caption = { type: "Textbox", name: "__posterButtonCaption", text: "قبلی" };
    const artwork = { type: "Rect", fill: "#6d28d9", name: "Artwork" };
    const text = { type: "Textbox", posterFieldId: name.id };
    const doc: DesignDoc = { version: 1, width: 400, height: 600, posterFields: [name, button], pages: [
      { id: "result", background: "#ffffff", objects: [
        { type: "Group", objects: [background, caption] },
        { type: "Group", objects: [artwork, { type: "Group", objects: [background, caption] }] },
        { type: "Group", posterFieldId: button.id, objects: [background, caption] },
        background, caption, text,
      ] },
    ] };
    const data = new FormData();
    data.set(name.id, "مهران");
    const result = await makePersonalizedPoster(posterPageDownload(doc, 0), data);
    expect(result.pages[0].objects).toEqual([
      { type: "Group", objects: [artwork] }, { ...text, text: "مهران", styles: {} },
    ]);
    expect(doc.pages[0].objects).toHaveLength(6);
  });

  it("binds template variables to icons and lines and preserves the artwork in the personalized poster", async () => {
    const icon = { type: "Path", width: 70, height: 66, left: 10, top: 20, originX: "left", originY: "top",
      scaleX: 2, scaleY: 2, posterFieldId: name.id };
    const line = { type: "Line", width: 150, height: 0, left: 100, top: 320, posterFieldId: button.id };
    const doc: DesignDoc = { version: 1, width: 400, height: 600, posterFields: [name, button], pages: [
      { id: "result", background: "#ffffff", objects: [icon, line] },
    ] };
    const fields = new Map(doc.posterFields?.map((field) => [field.id, field]));
    const inline = new Set<string>();
    findInlineFields(doc.pages[0].objects, fields, inline);
    expect([...inline]).toEqual([name.id]);
    expect(boundPosterButton(line, fields)?.target).toBe("download");
    expect(usesPosterButtonSkin(line)).toBe(false);
    expect(posterFrameSize(150, 0).height).toBeGreaterThan(0);
    expect(canBindPosterField("photo", "Circle")).toBe(true);
    expect(canBindPosterField("text", "activeSelection")).toBe(false);

    const data = new FormData();
    data.set(name.id, "مهران");
    const result = await makePersonalizedPoster(posterPageDownload(doc, 0), data);
    expect(result.pages[0].objects).toEqual([icon, expect.objectContaining({
      type: "Textbox", text: "مهران", left: 80, top: 86, originX: "center", originY: "center", scaleX: 2,
    })]);
    expect(personalizePoster(doc, new Map([[name.id, "آزمایشی"]]), true).pages[0].objects).toEqual([icon, line]);
    const readout = { ...doc, pages: [{ ...doc.pages[0], objects: [{ ...icon, showValue: true }, line] }] };
    expect(personalizePoster(readout, new Map([[name.id, "آزمایشی"]]), true).pages[0].objects[1].text).toBe("آزمایشی");
  });

  it("exports the current page with its variables and removes its controls", () => {
    const doc: DesignDoc = { version: 1, width: 400, height: 600, posterFields: [name, button], pages: [
      { id: "input", background: "#ffffff", objects: [] },
      { id: "result", background: "#ffffff", objects: [{ type: "textbox", posterFieldId: name.id },
        { type: "rect", posterFieldId: button.id }, { type: "textbox", clickTarget: "previous" }] },
    ] };
    const download = posterPageDownload(doc, 1);
    expect(download.pages.map((page) => page.id)).toEqual(["result"]);
    expect(download.pages[0].objects).toEqual([{ type: "textbox", posterFieldId: name.id }]);
    expect(download.posterFields).toEqual([name]);
    expect(doc.pages[1].objects).toHaveLength(3);
  });
});
