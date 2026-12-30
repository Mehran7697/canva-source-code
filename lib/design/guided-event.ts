import { rect, text } from "./builders";
import { bindTemplateFields, EDUCATIONAL_SIZE, EDUCATIONAL_TEMPLATES, type EducationCategory } from "./educational-templates";
import { scaleObjects } from "./scale";
import { destination } from "./navigation";
import { posterSentenceInputFields } from "./poster-fields";
import { newPageId, type DesignDoc, type PageData, type PosterField, type SerializedObject } from "./types";

export type GuidedStage = NonNullable<PageData["flowRole"]>;
export type GuidedRule = NonNullable<PageData["flowRule"]>;
export const GUIDED_STAGE_LABELS = { start: "شروع", content: "محتوا", end: "پایان" } as const;

export function isGuidedEvent(pages: readonly PageData[]): boolean {
  return pages.length >= 3 && pages[0].flowRole === "start" &&
    pages[pages.length - 1].flowRole === "end" &&
    pages.slice(1, -1).every(page => page.flowRole === "content");
}

export function stageForEducation(id: EducationCategory): GuidedStage {
  return id === "start" ? "start" : id === "finish" ? "end" : "content";
}

export function guidedInsertionIndex(pages: readonly PageData[], afterIndex: number): number {
  return isGuidedEvent(pages) ? Math.max(0, Math.min(afterIndex, pages.length - 2)) : afterIndex;
}
export function canRemoveGuidedPage(pages: readonly PageData[], index: number): boolean {
  return !isGuidedEvent(pages) ? pages.length > 1 : pages.length > 3 && pages[index]?.flowRole === "content";
}
export function canMoveGuidedPage(pages: readonly PageData[], from: number, to: number): boolean {
  if (!isGuidedEvent(pages)) return true;
  if (pages[from]?.flowRole !== "content" || pages[to]?.flowRole !== "content") return false;
  const ordered = [...pages];
  const [moved] = ordered.splice(from,1); ordered.splice(to,0,moved);
  return ordered.every((page,index) => (page.flowRule?.routes ?? []).every(rule =>
    ordered.findIndex(p => p.id === rule.targetPageId) > index));
}

// Preserve intentionally unbound variables; remove only fields exclusively used by removed pages.
export function fieldsAfterRemovingPages(fields: PosterField[], removed: PageData[], remaining: PageData[]): PosterField[] {
  const before = JSON.stringify(removed), after = JSON.stringify(remaining);
  return fields.filter(field => !before.includes(JSON.stringify(field.id)) || after.includes(JSON.stringify(field.id)));
}

export function createGuidedEvent(): DesignDoc {
  let fields: PosterField[] = [];
  const pages = (["start", "choice", "finish"] as const).map(id => {
    const template = EDUCATIONAL_TEMPLATES.find(t => t.id === id)!;
    const bound = bindTemplateFields([template.page], template.fields, fields);
    fields = [...fields, ...bound.fields];
    const role = stageForEducation(id);
    return { ...bound.pages[0], id: newPageId(), name: GUIDED_STAGE_LABELS[role], flowRole: role };
  });
  return { version: 1, ...EDUCATIONAL_SIZE, posterLayout: "responsive", pages, posterFields: fields };
}

function navigationButton(x: number, y: number, w: number, title: string, target: string, primary: boolean): SerializedObject {
  return { type: "Group", left: x+w/2, top:y+50, width:w, height:100, originX:"center", originY:"center",
    name:title, clickTarget:target, checkInputs:target==="next", objects:[
      rect(-w/2,-50,w,100,primary?"#6543DC":"#DFD8FF",{radius:25}),
      text(-w*.45,-20,w*.9,title,{fontSize:34,fill:primary?"#FFFFFF":"#211744",align:"center",fontWeight:"bold"}),
    ] };
}

export function newGuidedContentPage(size: { width:number; height:number }): PageData {
  const objects = [
    text(90,180,720,"صفحهٔ محتوا",{fontSize:66,fill:"#211744",align:"center",fontWeight:"bold"}),
    text(105,340,690,"محتوای دلخواهت را اینجا طراحی کن\nیا از بخش قالب‌ها یک سؤال آماده انتخاب کن.",{fontSize:36,fill:"#634C87",align:"center"}),
    navigationButton(116,958,392,"ادامه","next",true),
    navigationButton(534,958,250,"قبلی","previous",false),
  ];
  return { id:newPageId(), name:GUIDED_STAGE_LABELS.content, flowRole:"content", background:"#F1F1FF",
    objects:scaleObjects(objects,EDUCATIONAL_SIZE,size) };
}

/** A condition is authored only for single-choice input fields visible on this page. */
export function guidedChoiceFields(page: PageData | undefined, fields: readonly PosterField[]): PosterField[] {
  const ids=new Set<string>();
  const byId=new Map(fields.map(field=>[field.id,field]));
  function visit(objects: SerializedObject[]) {
    for(const obj of objects) {
      if(obj.visible === false) continue;
      if(typeof obj.posterFieldId === "string" && !obj.showValue) ids.add(obj.posterFieldId);
      if(!obj.showValue) for(const field of posterSentenceInputFields(obj,byId)) ids.add(field.id);
      if(Array.isArray(obj.objects)) visit(obj.objects as SerializedObject[]);
    }
  }
  if(page) visit(page.objects);
  return fields.filter(field=>ids.has(field.id) && field.kind==="choice" && field.showOnPoster && field.choiceView!=="checkboxes");
}

export function validGuidedRule(pages: readonly PageData[], fields: readonly PosterField[], index: number, rule?: GuidedRule): GuidedRule | undefined {
  if(!rule || !isGuidedEvent(pages) || index<0 || index>=pages.length-1) return;
  const field=guidedChoiceFields(pages[index], fields).find(f=>f.id===rule.fieldId);
  if(!field) return;
  const used=new Set<string>();
  const routes=rule.routes.filter(r=>{
    if(used.has(r.value)||!field.options.includes(r.value)||pages.findIndex(p=>p.id===r.targetPageId)<=index) return false;
    used.add(r.value);return true;
  });
  return routes.length?{fieldId:field.id,routes}:undefined;
}

export function guidedDestination(doc: DesignDoc, current: number, target: string, entries: Record<string,string>, history: readonly number[]): number | undefined {
  if(!isGuidedEvent(doc.pages)) return destination(doc,current,target);
  if(target==="previous" && history.length) return history.at(-1);
  if(target==="next") {
    const rule=validGuidedRule(doc.pages,doc.posterFields??[],current,doc.pages[current]?.flowRule);
    const match=rule?.routes.find(route=>entries[rule.fieldId]===route.value);
    if(match) return destination(doc,current,match.targetPageId);
  }
  return destination(doc,current,target);
}

export function guidedHistoryAfter(history: readonly number[], from: number, target: string): number[] {
  return target==="previous" && history.length ? history.slice(0,-1) : [...history,from];
}
