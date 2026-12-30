import {describe,expect,it} from "vitest";
import {createGuidedEvent,newGuidedContentPage} from "@/lib/design/guided-event";
import {focusedPageFields,focusedTextLayers,campaignPageProgress,campaignPageTitle} from "@/lib/design/focused-campaign";
describe("focused campaign content",()=>{
  it("only exposes the input fields belonging to the current page",()=>{
    const doc=createGuidedEvent();
    const [start,question,end]=doc.pages;
    expect(focusedPageFields(start,doc.posterFields!).map(f=>f.kind)).toEqual(["button"]);
    expect(focusedPageFields(question,doc.posterFields!).map(f=>f.kind)).toEqual(["choice","button","button"]);
    expect(focusedPageFields(end,doc.posterFields!).map(f=>f.button?.target)).toEqual(["download","previous"]);
  });
  it("excludes hidden, locked, bound and button layers while retaining editable empty text",()=>{
    const doc=createGuidedEvent(); const page=doc.pages[0];
    page.objects=[
      {id:"first",text:"Title",top:20,fontSize:50},
      {id:"empty",text:"",top:40},
      {id:"locked",text:"Secret",locked:true},
      {id:"hidden",text:"Hidden",visible:false},
      {id:"variable",text:"Value",posterFieldId:"v"},
      {id:"inline",text:"Value",posterTextBindings:[{token:"Value",fieldId:"v"}]},
      {id:"button",text:"Next",clickTarget:"next"},
      {id:"symbol",text:"→"}
    ];
    expect(focusedTextLayers(page).map(t=>t.id)).toEqual(["first","empty"]);
  });
});

describe("direct layout editing",()=>{
  it("keeps the existing title and question roles when text layers move across one another",()=>{
    const doc=createGuidedEvent();
    const [start,q]=doc.pages;
    const originalTitle=campaignPageTitle(start,doc.posterFields!);
    const originalQuestion=campaignPageTitle(q,doc.posterFields!);
    for(const page of [start,q]){
      const old=focusedTextLayers(page,false).map(x=>x.text);
      page.objects=page.objects.map(object=>typeof object.text==="string"?{...object,top:1200-(Number(object.top)||0)}:object);
      expect(focusedTextLayers(page,false).map(x=>x.text)).toEqual(old);
    }
    expect(campaignPageTitle(start,doc.posterFields!)).toBe(originalTitle);
    expect(campaignPageTitle(q,doc.posterFields!)).toBe(originalQuestion);
  });
});

describe("per-page campaign progress",()=>{
  it("numbers each content page independently and highlights the actual page",()=>{
    const doc=createGuidedEvent();
    doc.pages.splice(2,0,newGuidedContentPage(doc),newGuidedContentPage(doc));
    const steps=campaignPageProgress(doc.pages,2);
    expect(steps.map(s=>s.number)).toEqual([1,2,3,4,5]);
    expect(steps.map(s=>s.contentOrdinal)).toEqual([undefined,1,2,3,undefined]);
    expect(steps.map(s=>s.status)).toEqual(["past","past","current","upcoming","upcoming"]);
    expect(campaignPageProgress(doc.pages,1).map(s=>s.status)).toEqual(["past","current","upcoming","upcoming","upcoming"]);
  });
  it("handles many pages and a new insertion without grouping content",()=>{
    const doc=createGuidedEvent();
    doc.pages.splice(2,0,...Array.from({length:30},()=>newGuidedContentPage(doc)));
    const steps=campaignPageProgress(doc.pages,doc.pages.length-1);
    expect(steps).toHaveLength(doc.pages.length);
    expect(steps.at(-2)?.contentOrdinal).toBe(31);
    expect(steps.at(-1)?.status).toBe("current");
  });
});

 it("uses the current question or custom name as the sidebar title",()=>{
  const doc=createGuidedEvent(); const [start,q,end]=doc.pages;
  expect(campaignPageTitle(start,doc.posterFields!)).not.toBe("شروع");
  expect(campaignPageTitle(q,doc.posterFields!)).not.toBe("محتوا");
  expect(campaignPageTitle(end,doc.posterFields!)).not.toBe("پایان");
  expect(campaignPageTitle({...q,name:"آزمون علوم"},doc.posterFields!)).toBe("آزمون علوم");
  expect(campaignPageTitle({...q,name:"صفحهٔ ۲",objects:[]},[])).toBe("محتوا");
 });

 it("keeps sidebar title and form order after visual layer reordering",()=>{
  const doc=createGuidedEvent(); const page=doc.pages[0];
  page.objects=page.objects.map((object,i)=>({...object,id:"layer-"+i}));
  const text=focusedTextLayers(page);
  const title=campaignPageTitle(page,doc.posterFields!);
  page.focusedTextOrder=text.map(layer=>layer.id);
  page.objects.reverse();
  expect(focusedTextLayers(page).map(layer=>layer.id)).toEqual(text.map(layer=>layer.id));
  expect(campaignPageTitle(page,doc.posterFields!)).toBe(title);
 });
