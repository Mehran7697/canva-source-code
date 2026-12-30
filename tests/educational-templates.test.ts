
import { describe, expect, it } from "vitest";
import { bindTemplateFields, isEducationalQuestion, EDUCATIONAL_CATEGORIES, EDUCATIONAL_SIZE, EDUCATIONAL_TEMPLATES } from "@/lib/design/educational-templates";
import { boundPosterButton, hasNavigation } from "@/lib/design/navigation";
import { readPosterText, makePersonalizedPoster, posterSentenceInputFields, personalizePoster } from "@/lib/design/poster-fields";
import { parseDesignDoc } from "@/lib/design/types";
import { focusedPageFields, inlineChoiceAsText } from "@/lib/design/focused-campaign";
import { guidedChoiceFields } from "@/lib/design/guided-event";

describe("educational poster templates", () => {
  it("adds a valid interactive page for each category", () => {
    expect(EDUCATIONAL_TEMPLATES.map(t => t.id)).toEqual(EDUCATIONAL_CATEGORIES.map(c => c.id));
    for (const t of EDUCATIONAL_TEMPLATES) {
      const bound = bindTemplateFields([t.page], t.fields, []);
      const doc = { version: 1 as const, ...EDUCATIONAL_SIZE, pages: [{ ...bound.pages[0], id: t.page.id }], posterFields: bound.fields };
      expect(parseDesignDoc(doc).ok, t.id).toBe(true);
      expect(hasNavigation(doc)).toBe(true);
      expect(bound.pages[0].objects.reduce((count,o)=>count+(o.posterFieldId?1:0)+posterSentenceInputFields(o,new Map(bound.fields.map(f=>[f.id,f]))).length,0)).toBe(t.fields.length);
      const fieldsById = new Map(bound.fields.map(f => [f.id, f]));
      const controls = bound.pages[0].objects.map(o => boundPosterButton(o, fieldsById)?.target).filter(Boolean);
      expect(controls).toContain(t.id === "finish" ? "download" : "next");
    }
  });

  it("gives repeated questions independent answers, reusing identical navigation controls", () => {
    const t = EDUCATIONAL_TEMPLATES.find(t => t.id === "choice")!;
    const first = bindTemplateFields([t.page], t.fields, []);
    const second = bindTemplateFields([t.page], t.fields, first.fields);
    const choice = second.fields[0];
    expect(second.fields).toHaveLength(1);
    expect(choice.kind).toBe("choice");
    expect(choice.id).not.toBe(first.fields.find(f => f.kind === "choice")?.id);
    expect(choice.options).toHaveLength(4);
    expect(readPosterText(choice, choice.options[0])).toBe(choice.options[0]);
    expect(() => readPosterText(choice, "")).toThrow();
  });

  it("includes fifteen interactive question types with distinct answer formats", () => {
    const byId = Object.fromEntries(EDUCATIONAL_TEMPLATES.map(t => [t.id, t.fields.filter(field => field.kind !== "button")]));
    expect(EDUCATIONAL_TEMPLATES.filter(t => isEducationalQuestion(t.id))).toHaveLength(15);
    expect(byId.choice[0]).toMatchObject({ kind: "choice", choiceView: "cards" });
    expect(byId["yes-no"][0]).toMatchObject({ choiceView: "cards", options: ["بله", "خیر"] });
    expect(byId["true-false"][0]).toMatchObject({ choiceView: "cards", options: ["درست", "نادرست"] });
    expect(byId["blank-choice"][0].choiceView).toBeUndefined();
    expect(byId["blank-choice"][0].kind).toBe("choice");
    expect(readPosterText(byId.numeric[0], "۱۲")).toBe("۱۲");
    expect(() => readPosterText(byId.numeric[0], "دوازده")).toThrow();
    expect(byId.match).toHaveLength(3);
    expect(byId.order).toHaveLength(3);
    expect(byId["two-blanks"]).toHaveLength(2);
    expect(byId.photo[0].kind).toBe("photo");
  });

  it("keeps multiple choices independent, validates the list, and prints readable text", async () => {
    const t = EDUCATIONAL_TEMPLATES.find(t => t.id === "multi")!;
    const bound = bindTemplateFields([t.page], t.fields, []);
    const field = bound.fields[0];
    const raw = JSON.stringify(["پرتقال", "سیب"]);
    expect(readPosterText(field, raw)).toBe(JSON.stringify(["سیب", "پرتقال"]));
    for (const invalid of ["[]", "سیب", '["سیب","سیب"]', '["انبه"]', "[17]"]) {
      expect(() => readPosterText(field, invalid)).toThrow();
    }
    const form = new FormData();
    form.set(field.id, raw);
    const doc = { version: 1 as const, ...EDUCATIONAL_SIZE, pages: [{ ...bound.pages[0], id: t.page.id }], posterFields: bound.fields };
    const exportDoc = await makePersonalizedPoster(doc, form);
    expect(exportDoc.pages[0].objects.map(object => object.text)).toContain("سیب، پرتقال");
    const repeated = bindTemplateFields([t.page], t.fields, bound.fields);
    expect(repeated.fields[0].choiceView).toBe("checkboxes");
    expect(repeated.fields[0].id).not.toBe(field.id);
  });

  it("binds a single inline choice at the literal ellipsis, independently on repeat and export", () => {
    const t=EDUCATIONAL_TEMPLATES.find(t=>t.id==="inline-blank-choice")!;
    const first=bindTemplateFields([t.page],t.fields,[]);
    const second=bindTemplateFields([t.page],t.fields,first.fields);
    const field=first.fields.find(f=>f.kind==="choice")!;
    const layer=first.pages[0].objects.find(o=>o.posterTextInput)!;
    expect(layer.text).toBe("زنبور از شهد گل … درست می‌کند.");
    expect(posterSentenceInputFields(layer,new Map(first.fields.map(f=>[f.id,f])))).toEqual([field]);
    expect(second.fields[0].id).not.toBe(field.id);
    expect(second.pages[0].objects.find(o=>o.posterTextInput)?.posterTextBindings).toEqual([{token:"…",fieldId:second.fields[0].id}]);
    const doc={version:1 as const,...EDUCATIONAL_SIZE,pages:[{...first.pages[0],id:t.page.id}],posterFields:first.fields};
    expect(personalizePoster(doc,new Map([[field.id,"عسل"]]),true).pages[0].objects.find(o=>o.posterTextInput)?.text).toBe("زنبور از شهد گل عسل درست می‌کند.");
    expect(focusedPageFields(doc.pages[0],first.fields)).toContainEqual(field);
    expect(guidedChoiceFields(doc.pages[0],first.fields)).toEqual([field]);
    const identified={...doc,pages:[{...doc.pages[0],objects:doc.pages[0].objects.map(o=>o.posterTextInput?{...o,id:"inline"}:o)}]};
    expect(inlineChoiceAsText(identified,0,"inline",field.id)).toMatchObject({id:field.id,kind:"text",options:[],required:true});
    expect(inlineChoiceAsText({...identified,pages:[...identified.pages,{...identified.pages[0],id:"other"}]},0,"inline",field.id)).toBeUndefined();
  });

  it("binds the typed answer to the same ellipsis and exports the typed word",()=>{
    const t=EDUCATIONAL_TEMPLATES.find(t=>t.id==="inline-blank-text")!;
    const bound=bindTemplateFields([t.page],t.fields,[]);
    const field=bound.fields.find(f=>f.kind==="text")!;
    const layer=bound.pages[0].objects.find(o=>o.posterTextInput)!;
    expect(layer.text).toBe("زنبور از شهد گل … درست می‌کند.");
    expect(posterSentenceInputFields(layer,new Map(bound.fields.map(f=>[f.id,f])))).toEqual([field]);
    expect(field.required).toBe(true);
    const doc={version:1 as const,...EDUCATIONAL_SIZE,pages:[{...bound.pages[0],id:t.page.id}],posterFields:bound.fields};
    expect(personalizePoster(doc,new Map([[field.id,"عسل"]]),true).pages[0].objects.find(o=>o.posterTextInput)?.text).toBe("زنبور از شهد گل عسل درست می‌کند.");
  });

  it("requests only first name and class in the student template", () => {
    const t = EDUCATIONAL_TEMPLATES.find(t => t.id === "student")!;
    expect(t.fields.filter(f => f.kind !== "button").map(f => f.label)).toEqual(["نام کوچک", "کلاس"]);
  });
});
