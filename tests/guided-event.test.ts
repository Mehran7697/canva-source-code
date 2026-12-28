import { describe, expect, it } from "vitest";
import { createGuidedEvent, isGuidedEvent, newGuidedContentPage, guidedInsertionIndex, canMoveGuidedPage, canRemoveGuidedPage, fieldsAfterRemovingPages, guidedDestination, guidedHistoryAfter, validGuidedRule } from "@/lib/design/guided-event";
import { parseDesignDoc, blankDoc } from "@/lib/design/types";
import { destination, hasNavigation, boundPosterButton } from "@/lib/design/navigation";

describe("guided event starter", () => {
  it("persists three named stages and navigates to the result", () => {
    const doc = createGuidedEvent(), saved = parseDesignDoc(JSON.parse(JSON.stringify(doc)));
    expect(saved.ok).toBe(true);
    if (!saved.ok) throw new Error(saved.error);
    expect(isGuidedEvent(saved.value.pages)).toBe(true);
    expect(saved.value.pages.map(p=>p.flowRole)).toEqual(["start","content","end"]);
    const fieldMap = new Map(doc.posterFields?.map(f=>[f.id,f]));
    const targets = doc.pages.map(p=>p.objects.map(o=>boundPosterButton(o,fieldMap)?.target).filter(Boolean));
    expect(targets[0]).toContain("next");
    expect(targets[1]).toEqual(expect.arrayContaining(["next","previous"]));
    expect(targets[2]).toContain("download");
    expect(destination(doc,0,"next")).toBe(1);
    expect(destination(doc,1,"next")).toBe(2);
    expect(destination(doc,2,"previous")).toBe(1);
    expect(doc.posterFields?.filter(f=>!["button","choice"].includes(f.kind))).toEqual([]);
  });
  it("inserts new content before the ending and prevents removing the boundary pages", () => {
    const doc = createGuidedEvent();
    const at = guidedInsertionIndex(doc.pages,doc.pages.length-1);
    const extra = newGuidedContentPage(doc);
    expect(extra.objects.map(o=>o.clickTarget).filter(Boolean)).toEqual(["next","previous"]);
    doc.pages.splice(at+1,0,extra);
    expect(isGuidedEvent(doc.pages)).toBe(true);
    expect(hasNavigation(doc)).toBe(true);
    expect(canRemoveGuidedPage(doc.pages,0)).toBe(false);
    expect(canRemoveGuidedPage(doc.pages,3)).toBe(false);
    expect(canRemoveGuidedPage(doc.pages,2)).toBe(true);
    expect(canMoveGuidedPage(doc.pages,1,2)).toBe(true);
    expect(canMoveGuidedPage(doc.pages,1,3)).toBe(false);
    expect(canRemoveGuidedPage(createGuidedEvent().pages,1)).toBe(false);
    expect(isGuidedEvent(blankDoc(600,800).pages)).toBe(false);
  });
  it("skips a page based on the selected answer and goes back to the page actually visited", () => {
    const doc=createGuidedEvent();
    doc.pages.splice(2,0,newGuidedContentPage(doc));
    const choice=doc.posterFields!.find(f=>f.kind==="choice")!;
    doc.pages[1].flowRule={fieldId:choice.id,routes:[{value:choice.options[0],targetPageId:doc.pages[3].id}]};
    expect(guidedDestination(doc,1,"next",{[choice.id]:choice.options[0]},[0])).toBe(3);
    expect(guidedDestination(doc,1,"next",{[choice.id]:choice.options[1]},[0])).toBe(2);
    expect(guidedDestination(doc,3,"previous",{},[0,1])).toBe(1);
    expect(guidedHistoryAfter([0,1],3,"previous")).toEqual([0]);
    expect(validGuidedRule(doc.pages,doc.posterFields!,1,{fieldId:choice.id,routes:[{value:choice.options[0],targetPageId:doc.pages[0].id}]})).toBeUndefined();
    expect(parseDesignDoc(doc).ok).toBe(true);
  });
  it("does not leave an orphaned required question after removing its page", () => {
    const doc=createGuidedEvent(), kept=fieldsAfterRemovingPages(doc.posterFields!,[doc.pages[1]],[doc.pages[0],doc.pages[2]]);
    expect(kept.some(f=>f.kind==="choice")).toBe(false);
    expect(kept.some(f=>f.kind==="button"&&f.button?.target==="download")).toBe(true);
  });
});
