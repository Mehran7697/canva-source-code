import { describe, it, expect } from "vitest";
import { createStoryPoster } from "@/lib/design/story-poster";
import { PARTICIPANT_COUNTER_TOKEN, applyParticipantCount, canCountRenderedResult, hasParticipantCounter, isParticipantResultPage, participantBrowserId } from "@/lib/design/participant-counter";
import { parseDesignDoc } from "@/lib/design/types";
import { templateFields } from "@/lib/design/csv";

describe("participant counter", () => {
  it("is opt-in and only replaces system marker layers", () => {
    const doc = createStoryPoster();
    expect(hasParticipantCounter(doc)).toBe(false);
    doc.pages[0].objects.push({type:"Textbox", text:PARTICIPANT_COUNTER_TOKEN});
    doc.pages[0].objects.push({type:"Textbox",text:PARTICIPANT_COUNTER_TOKEN + " نفر",posterParticipantCounter:true});
    const parsed=parseDesignDoc(doc);
    expect(parsed.ok).toBe(true);
    expect(hasParticipantCounter(doc)).toBe(true);
    const count=applyParticipantCount(doc,1764);
    expect(count.pages[0].objects.at(-1)?.text).toBe((1764).toLocaleString("fa-IR")+" نفر");
    expect(count.pages[0].objects.at(-2)?.text).toBe(PARTICIPANT_COUNTER_TOKEN);
    expect(count.pages[1]).toBe(doc.pages[1]);
    const onlyCounter = {...doc, pages:[{...doc.pages[0], objects:[doc.pages[0].objects.at(-1)!]}]};
    expect(templateFields(onlyCounter)).toEqual([]);
    expect(applyParticipantCount(doc,null).pages[0].objects.at(-1)?.text).toBe("— نفر");
    expect(doc.pages[0].objects.at(-1)?.text).toBe(PARTICIPANT_COUNTER_TOKEN+" نفر");
  });
  it("only counts when reaching a valid result, never the first page or missing responses", () => {
    const doc=createStoryPoster();
    const index=doc.pages.findIndex(page=>page.id===doc.storyPoster!.pageId);
    const entries=Object.fromEntries(doc.storyPoster!.questionIds.map(id=>[id,doc.posterFields!.find(field=>field.id===id)!.options[0]]));
    expect(isParticipantResultPage(doc,doc.pages[0].id)).toBe(false);
    expect(canCountRenderedResult(doc,0,entries,{})).toBe(false);
    expect(canCountRenderedResult(doc,index,{},{})).toBe(false);
    expect(canCountRenderedResult(doc,index,entries,{})).toBe(true);
  });
  it("persists anonymous per-event identifiers and avoids repeated counts if storage is blocked", () => {
    const map=new Map<string,string>();
    const storage={getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);}};
    const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222";
    expect(participantBrowserId(storage,"event-a",()=>a)).toBe(a);
    expect(participantBrowserId(storage,"event-a",()=>b)).toBe(a);
    expect(participantBrowserId(storage,"event-b",()=>b)).toBe(b);
    expect(participantBrowserId({getItem:()=>null,setItem:()=>{throw Error("blocked");}},"event-c",()=>a)).toBeNull();
  });
});
