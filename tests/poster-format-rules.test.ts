import { describe, expect, it } from "vitest";
import { canBindPosterField, makePersonalizedPoster, personalizePoster, posterFrameSize, posterPageDownload, posterTextToken, posterSentenceInputFields, posterSentenceParts, computedPosterText, readPosterText } from "@/lib/design/poster-fields";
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


describe("interactive variables inside a sentence", () => {
  const grade: PosterField = { ...name, id: "c78061aa-9023-4f85-8625-6967ef1473fb", label: "پایه", required: false };
  const n = posterTextToken(name, []), g = posterTextToken(grade, []);
  const sentence = { type: "Textbox", text: "من " + n + " هستم و پایه " + g + " درس می‌خوانم، " + n, fontSize: 24,
    posterTextBindings: [{ token: n, fieldId: name.id }, { token: g, fieldId: grade.id }] };
  const doc: DesignDoc = { version: 1, width: 400, height: 600, posterFields: [name, grade, button], pages: [
    { id: "input", background: "#ffffff", objects: [{ type: "Textbox", posterFieldId: name.id }, { type: "Textbox", posterFieldId: grade.id }] },
    { id: "result", background: "#ffffff", objects: [sentence, { type: "Rect", posterFieldId: button.id }, { type: "Textbox", text: n }] },
  ] };
  it("replaces only linked tokens, including repeated tokens, while keeping literal text and existing inputs", async () => {
    const entries = new Map([[name.id, "علی"], [grade.id, "پنجم"]]);
    const preview = personalizePoster(doc, entries, true);
    expect(preview.pages[1].objects[0].text).toBe("من علی هستم و پایه پنجم درس می‌خوانم، علی");
    expect(preview.pages[1].objects[0].fontSize).toBe(24);
    expect(preview.pages[1].objects[2].text).toBe(n);
    expect(doc.pages[1].objects[0].text).toBe(sentence.text);
    const data = new FormData();
    for (const [id, value] of entries) data.set(id, value);
    const output = await makePersonalizedPoster(posterPageDownload(doc, 1), data);
    expect(output.pages[0].objects[0].text).toBe(preview.pages[1].objects[0].text);
    expect(output.pages[0].objects).toHaveLength(2);
    expect(posterPageDownload(doc, 1).posterFields).toEqual([name, grade]);
  });
  it("shows blanks before input, resolves renamed fields by ID, and never recursively expands input", () => {
    expect(personalizePoster(doc, new Map(), true).pages[1].objects[0].text).toBe("من … هستم و پایه … درس می‌خوانم، …");
    const renamed = { ...doc, posterFields: [{ ...name, label: "نام جدید" }, grade, button] };
    expect(personalizePoster(renamed, new Map([[name.id, g], [grade.id, "پنجم"]]), true).pages[1].objects[0].text)
      .toBe("من " + g + " هستم و پایه پنجم درس می‌خوانم، " + g);
  });
});


it("reads only explicitly enabled in-sentence inputs and preserves surrounding words", () => {
  const token = posterTextToken(name, []), bindings = [{ token, fieldId: name.id }];
  const layer = { type: "Textbox", text: "من " + token + " هستم.", posterTextBindings: bindings };
  const fields = new Map([[name.id, name]]);
  expect(posterSentenceParts(layer.text, bindings)).toEqual([{ text: "من ", fieldId: undefined }, { text: token, fieldId: name.id }, { text: " هستم.", fieldId: undefined }]);
  expect(posterSentenceInputFields(layer, fields)).toEqual([]);
  const input = { ...layer, posterTextInput: true };
  expect(posterSentenceInputFields(input, fields)).toEqual([name]);
  const ids = new Set<string>();
  findInlineFields([input], fields, ids);
  expect([...ids]).toEqual([name.id]);
  expect(posterSentenceInputFields(input, new Map([[name.id, { ...name, showOnPoster: false }]]))).toEqual([]);
});


it("computes four different results and a partial family album without requiring absent members", async () => {
  const ids = ["c78061aa-9023-4f85-8625-6967ef1473fa","c78061aa-9023-4f85-8625-6967ef1473fb","c78061aa-9023-4f85-8625-6967ef1473fc"];
  const others = ["c78061aa-9023-4f85-8625-6967ef1473fd","c78061aa-9023-4f85-8625-6967ef1473fe","c78061aa-9023-4f85-8625-6967ef1473ff"];
  const all: PosterField[] = [...ids,...others].map(id=>({id,label:id,kind:"choice",options:["a","b","c","d"],required:true,showOnPoster:true}));
  const map = new Map(all.map(f=>[f.id,f]));
  const outcomes = ["A","B","C","D"];
  const poem = (inputIds: string[]) => ({type:"Textbox", text:"فال", posterComputed:{kind:"choice-result",ids:inputIds,outcomes,pending:"در انتظار"}});
  const progress = {type:"Textbox",text:"پیشرفت",posterComputed:{kind:"completed-count",groups:[ids,others],suffix:""}};
  const allDoc: DesignDoc = {version:1,width:400,height:600,posterFields:all,pages:[{id:"album",background:"#ffffff",objects:[poem(ids),poem(others),progress]}]};
  const allOutcomes = new Set<string>();
  for (const a of all[0].options) for (const b of all[0].options) for(const c of all[0].options) {
    const value = computedPosterText(poem(ids),map,new Map([[ids[0],a],[ids[1],b],[ids[2],c]]));
    allOutcomes.add(value!);
  }
  expect([...allOutcomes].sort()).toEqual(outcomes);
  expect(computedPosterText(progress,map,new Map())).toBe("۰ از ۲");
  const form = new FormData(); ids.forEach(id=>form.set(id,"b"));
  const rendered = await makePersonalizedPoster(posterPageDownload(allDoc,0),form);
  expect(rendered.pages[0].objects.map(o=>o.text)).toEqual(["D","در انتظار","۱ از ۲"]);
  expect(allDoc.posterFields!.every(f=>f.required)).toBe(true);
});
