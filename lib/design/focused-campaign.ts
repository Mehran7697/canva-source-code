import { posterFieldSchema, type DesignDoc, type PageData, type PosterField, type SerializedObject } from "./types";
import { posterSentenceInputFields } from "./poster-fields";

/** Only show editable content from the active page, not other pages or decoration. */
export function focusedTextLayers(page: PageData, requireId = true) {
  const order=new Map((page.focusedTextOrder??[]).map((id,index)=>[id,index]));
  const objects=order.size?[...page.objects].sort((a,b)=>(order.get(String(a.id))??Infinity)-(order.get(String(b.id))??Infinity)):page.objects;
  return objects.filter(object => (!requireId || typeof object.id === "string") && typeof object.text === "string" &&
    object.visible !== false && !object.locked && !object.posterFieldId && !object.clickTarget &&
    !(Array.isArray(object.posterTextBindings) && object.posterTextBindings.length) &&
    ((object.text as string).trim()==="" || /[\p{L}\p{N}]/u.test(object.text as string)))
    .map(object => ({ id: typeof object.id === "string" ? object.id : "", text: object.text as string, size: Number(object.fontSize) || 0,
      top: Number(object.top) || 0 }));
  // Content labels are independent of geometry and visual stacking order.
}

export function focusedPageFields(page: PageData, fields: readonly PosterField[]) {
  const ids = new Set<string>();
  const byId = new Map(fields.map(field=>[field.id,field]));
  function visit(objects: SerializedObject[]) {
    for (const object of objects) {
      if (object.visible === false || object.locked) continue;
      if (typeof object.posterFieldId === "string" && !object.showValue) ids.add(object.posterFieldId);
      if (!object.showValue) for (const field of posterSentenceInputFields(object,byId)) ids.add(field.id);
      if (Array.isArray(object.objects)) visit(object.objects as SerializedObject[]);
    }
  }
  visit(page.objects);
  return fields.filter(field => field.showOnPoster && ids.has(field.id));
}

export function focusedSentenceLayers(page: PageData, fields: readonly PosterField[]) {
  const byId=new Map(fields.map(field=>[field.id,field]));
  return page.objects.filter(object=>object.visible!==false&&!object.locked&&typeof object.id==="string"&&typeof object.text==="string")
    .flatMap(object=>{const inputs=posterSentenceInputFields(object,byId);return inputs.length?[{id:object.id as string,text:object.text as string,fields:inputs}]:[]});
}

/** Convert only an isolated literal-ellipsis choice; never invalidate a rule or shared variable. */
export function inlineChoiceAsText(doc: DesignDoc, pageIndex: number, layerId: string, fieldId: string): PosterField | undefined {
  const page=doc.pages[pageIndex];
  const layer=page?.objects.find(o=>o.id===layerId);
  const field=doc.posterFields?.find(f=>f.id===fieldId);
  if(!page||!layer||!field||field.kind!=="choice"||field.choiceView==="checkboxes"||layer.locked||layer.visible===false||layer.posterTextInput!==true||typeof layer.text!=="string"||!layer.text.includes("…"))return;
  const bindings=Array.isArray(layer.posterTextBindings)?layer.posterTextBindings:[];
  if(!bindings.some(b=>b.token==="…"&&b.fieldId===fieldId))return;
  const marker=JSON.stringify(fieldId);
  const otherPages=doc.pages.map((p,i)=>i===pageIndex?{...p,objects:p.objects.filter(o=>o.id!==layerId)}:p);
  if(JSON.stringify({pages:otherPages,storyPoster:doc.storyPoster,bookFestival:doc.bookFestival}).includes(marker))return;
  const remainingLayer={...layer,posterTextBindings:bindings.filter(b=>b.fieldId!==fieldId)};
  if(JSON.stringify(remainingLayer).includes(marker))return;
  const parsed=posterFieldSchema.safeParse({id:field.id,label:field.label,kind:"text",options:[],required:field.required,showOnPoster:true});
  return parsed.success?parsed.data:undefined;
}

/** Prefer a custom page name, otherwise the same heading or question shown in the focused editor. */
export function campaignPageTitle(page: PageData, fields: readonly PosterField[]): string {
  const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g," ").trim();
  const role = page.flowRole ?? "content";
  const stage = role === "start" ? "شروع" : role === "end" ? "پایان" : "محتوا";
  const name = clean(page.name);
  if (name && !["شروع","محتوا","پایان","صفحهٔ محتوا"].includes(name) &&
      !/^صفحه[ٔ‌ ]*[\d۰-۹٠-٩]+$/.test(name)) return name;
  const layers = focusedTextLayers(page,false);
  const primary = layers.filter(layer=>layer.size>=34);
  const main = primary.length ? primary : layers;
  const question = role === "content" && main.length>2 && focusedPageFields(page,fields).some(field=>field.kind!=="button");
  const heading = (question ? main.slice(2) : main).map(layer=>clean(layer.text)).find(Boolean);
  return heading || stage;
}

/** One indicator per actual page, including every individual content page. */
export function campaignPageProgress(pages: readonly PageData[], activeIndex: number) {
  let contentCount = 0;
  return pages.map((page, index) => {
    const role = page.flowRole ?? "content";
    return {
      id: page.id,
      name: page.name,
      number: index + 1,
      role,
      contentOrdinal: role === "content" ? ++contentCount : undefined,
      status: index === activeIndex ? "current" as const : index < activeIndex ? "past" as const : "upcoming" as const,
    };
  });
}
