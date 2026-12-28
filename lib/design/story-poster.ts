import { circle, rect, text } from "./builders";
import type { DesignDoc, PageData, PosterField, SerializedObject } from "./types";

export const STORY_TITLE = "قصه‌ساز · چهار انتخاب";
export const STORY_QUESTIONS = [
  { title: "چه جور قصه‌ای بسازیم؟", label: "نوع قصه", token: "شروع", options: ["ماجراجویی","معمایی","علمی‌تخیلی","طنز"],
    lines: ["این ماجراجویی با پیدا شدن یک نقشه شروع شد.", "همه‌چیز از یک سرنخ عجیب شروع شد.", "قصه با یک پیام از آینده آغاز شد.", "ماجرا با یک اشتباه خنده‌دار شروع شد."] },
  { title: "قصه کجا اتفاق بیفته؟", label: "جای قصه", token: "جا", options: ["جنگل","کتابخانه","جزیره","شهر"],
    lines: ["قدم‌ها به دل یک جنگل سبز رسیدند.", "ردّ ماجرا به یک کتابخانهٔ قدیمی رسید.", "قصه در جزیره‌ای دور ادامه پیدا کرد.", "ماجرا از کوچه‌های یک شهر شلوغ گذشت."] },
  { title: "چه کسی کمک کنه؟", label: "همراه", token: "همراه", options: ["روباه","جغد","گربه","ربات"],
    lines: ["یک روباه کنجکاو راه را نشان داد.", "یک جغد دانا کمک کرد سرنخ‌ها کنار هم قرار بگیرند.", "یک گربهٔ بازیگوش کلید را پیدا کرد.", "یک ربات کوچک مشکل را با یک ایدهٔ تازه حل کرد."] },
  { title: "آخر قصه چی بشه؟", label: "پایان", token: "پایان", options: ["جشن","کشف راز","دوستی","ماجرای تازه"],
    lines: ["آخر قصه، همه با هم جشن گرفتند.", "در پایان، رازِ ماجرا فاش شد.", "این قصه با شروع یک دوستی تمام شد.", "درست وقتی همه‌چیز تمام شد، یک ماجرای تازه شروع شد."] },
] as const;

const paper = "#fff2dd", ink = "#332245", accent = "#682d80", pale = "#ebd9f4", cream = "#fffaf2";
const W = 900, H = 1200;
const txt = (x: number,y: number,w: number,value: string,size: number,name: string,bold = false) =>
  text(x,y,w,value,{name,fontSize:size,fontWeight:bold?"bold":"normal",fill:ink,align:"center"});

export function createStoryPoster(): DesignDoc {
  const fields: PosterField[] = [];
  const questionIds: string[] = [];
  const button = (x: number,w: number,label: string,target: string,validate = false, secondary = false): SerializedObject => {
    const id = crypto.randomUUID();
    const color = secondary ? pale : accent;
    const fg = secondary ? ink : "#ffffff";
    fields.push({ id,label,kind:"button",options:[],required:false,showOnPoster:true,button:{caption:label,target,validate,color,ink:fg} });
    return { type:"Group",left:x+w/2,top:1110,width:w,height:84,name:label,posterFieldId:id,objects:[
      rect(-w/2,-42,w,84,color,{radius:26,name:"__posterButtonBackground"}),
      text(-w*.45,-21,w*.9,label,{name:"__posterButtonCaption",fontSize:34,fill:fg,align:"center",fontWeight:"bold"}),
    ] };
  };
  const pages: PageData[] = STORY_QUESTIONS.map((q,index) => {
    const id = crypto.randomUUID(); questionIds.push(id);
    fields.push({id,label:q.label,kind:"choice",options:[...q.options],required:true,showOnPoster:true});
    const options = q.options.flatMap((label,i)=>[
      {...rect(116,397+i*138,668,112,cream,{radius:25,stroke:pale,strokeWidth:4,name:"نمونهٔ جای گزینه"}),storyMock:true},
      {...txt(152,427+i*138,596,label,35,"نمونهٔ متن گزینه"),storyMock:true},
    ]);
    return {id:crypto.randomUUID(),name:q.label,background:paper,objects:[
      circle(767,154,75,"#f8deb4"),circle(139,299,36,pale),
      rect(286,111,328,66,pale,{radius:33}),
      txt(300,124,300,"قصه‌ساز · "+["۱","۲","۳","۴"][index]+" از ۴",30,"شمارهٔ سؤال",true),
      txt(73,235,754,q.title,57,"متن سؤال",true),
      txt(116,334,668,"یکی از چهار گزینه رو انتخاب کن.",29,"راهنما"),
      ...options,
      {...rect(116,391,668,550,"transparent",{name:"کادر چهار گزینهٔ سؤال"}),posterFieldId:id},
      button(index ? 119 : 207,index ? 436 : 486,index===3?"ساخت قصه":"بعدی","next",true),
      ...(index ? [button(575,205,"قبلی","previous",false,true)] : []),
    ]};
  });
  const resultPageId = crypto.randomUUID();
  pages.push({id:resultPageId,name:"قصهٔ من",background:paper,objects:[
    rect(60,55,780,951,cream,{radius:46,stroke:"#e9c995",strokeWidth:4}),circle(725,165,48,pale),circle(173,164,34,"#f8deb4"),
    txt(140,126,620,"قصهٔ من",83,"تیتر قصه",true),
    txt(148,264,604,"چهار انتخاب، یک قصه",32,"زیرتیتر"),
    ...STORY_QUESTIONS.flatMap((q,index) => [
      rect(112,357+index*148,676,122,index%2 ? "#fcf0dc" : "#f3e7f7",{radius:22,name:"پس‌زمینهٔ جمله"}),
      txt(138,383+index*148,624,"{{"+q.token+"}}",33,"جملهٔ "+q.token),
    ]),
    button(119,436,"دانلود قصه","download"),
    button(575,205,"قبلی","previous",false,true),
  ]});
  return {version:1,width:W,height:H,pages,posterFields:fields,storyPoster:{pageId:resultPageId,questionIds:[questionIds[0],questionIds[1],questionIds[2],questionIds[3]]}};
}

export function buildStory(doc: DesignDoc, entries: Record<string,string>) {
  if (!doc.storyPoster) return null;
  const lines: Record<string,string> = {};
  for (const [i,q] of STORY_QUESTIONS.entries()) {
    const id = doc.storyPoster.questionIds[i];
    const field = doc.posterFields?.find(f=>f.id===id && f.kind==="choice");
    if (field?.options.length !== q.options.length) return null;
    const index = field.options.indexOf(entries[id]);
    if (index < 0) return null;
    lines[q.token] = q.lines[index];
  }
  return lines;
}

export function applyStory(doc: DesignDoc, lines: Record<string,string> | null): DesignDoc {
  if (!doc.storyPoster) return doc;
  function edit(layer: SerializedObject, result: boolean): SerializedObject {
    if(layer.storyMock === true) return {...layer,visible:false};
    if(Array.isArray(layer.objects)) return {...layer,objects:(layer.objects as SerializedObject[]).map(child=>edit(child,result))};
    if (!result || typeof layer.text!=="string") return layer;
    const value = layer.text.replace(/\{\{([^{}]+)\}\}/g,(token,key:string)=>StoryTokens.has(key) ? lines?.[key] ?? "" : token);
    return value===layer.text ? layer : {...layer,text:value,styles:{}};
  }
  return {...doc,pages:doc.pages.map(page=>({...page,objects:page.objects.map(layer=>edit(layer,page.id===doc.storyPoster?.pageId))}))};
}
const StoryTokens = new Set<string>(STORY_QUESTIONS.map(q=>q.token));
