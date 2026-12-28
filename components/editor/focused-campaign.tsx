"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, Eye, LayoutTemplate, PanelRightClose, PanelRightOpen, Pencil, Plus, Trash2, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FocusedLayoutCanvas } from "./focused-layout-canvas";
import { FocusedSelectionPanel } from "./focused-selection-panel";
import { formatNumber } from "@/lib/i18n";
import { focusedTextLayers, focusedPageFields } from "@/lib/design/focused-campaign";
import { guidedChoiceFields, GUIDED_STAGE_LABELS } from "@/lib/design/guided-event";
import { posterFieldSchema, type PosterField } from "@/lib/design/types";
import { useEditor } from "./editor-context";
import { BackgroundPanel, ElementsPanel, TemplatesPanel, TextPanel, UploadsPanel } from "./panels";
import { CAMPAIGN_SETTINGS, CampaignSettingsTabs, type CampaignSettingsSection } from "./campaign-settings-tabs";
import type { ElementCategory } from "./elements";
import { COUNTER_TEMPLATES, counterTemplateObjects } from "@/lib/design/counter-templates";
import { rect } from "@/lib/design/builders";
import type { PosterButtonAction } from "@/lib/design/navigation";
import { GuidedRuleDialog } from "./guided-rule-dialog";
import { CampaignPageSidebar } from "./campaign-page-sidebar";

function TextBox({label, value, onSave, limit = 5000, multiline = true, stacked = false, number, displayLabel}: {label: string; value: string; onSave: (v:string)=>void|boolean; limit?: number; multiline?: boolean; stacked?:boolean; number?:string; displayLabel?:string}) {
  const [draft,setDraft] = useState(value);
  useEffect(()=>setDraft(value),[value]);
  const props = {value:draft, maxLength:limit, dir:"auto" as const, onChange:(event:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setDraft(event.target.value),
    onBlur:()=>{if(draft!==value && onSave(draft)===false)setDraft(value)}, className:`min-w-0 w-full resize-y rounded-lg border border-[#8B8499] bg-[#F0EDF4] px-2 py-1 text-sm leading-5 text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 ${multiline?"min-h-12":"h-8"}`};
  return <label className={`min-w-0 ${stacked?"grid gap-1":number?"flex items-center gap-1.5":"grid gap-1 @min-[420px]:grid-cols-[104px_minmax(0,1fr)] @min-[420px]:items-start"} text-xs font-medium text-ink-700`}><span className={number?"shrink-0 rounded bg-[#DAD4E3] px-1.5 py-0.5 text-[#575368]":"self-center"} aria-hidden={number?true:undefined}>{number??displayLabel??label}</span>{multiline ? <textarea {...props} aria-label={label} rows={2}/> : <input {...props} aria-label={label}/>}</label>;
}

function FieldContent({field}: {field:PosterField}) {
  const {engine,state,notify}=useEditor();
  function save(next:PosterField){
    const checked=posterFieldSchema.safeParse(next);
    if(!checked.success){notify("مقدار معتبر نیست؛ تغییر ذخیره نشد.","error");return false}
    if(state.pages.some(({data:page})=>page.flowRule?.fieldId===field.id && page.flowRule.routes.some(route=>!checked.data.options.includes(route.value)))){
      notify("این گزینه مسیر شرطی دارد؛ ابتدا شرط آن را از تنظیمات بیشتر تغییر بده.","error");return false;
    }
    engine.savePosterField(checked.data);return true;
  }
  if(field.kind==="button" && field.button) {
    const button=field.button;
    const actions=[{value:"next",label:"صفحهٔ بعد"},{value:"previous",label:"صفحهٔ قبل"},{value:"download",label:"دانلود پوستر"},{value:"share",label:"اشتراک‌گذاری"},{value:"invite",label:"دعوت"}];
    const destinations=state.pages.map((page,i)=>({value:page.id,label:"صفحهٔ "+formatNumber(i+1)+(page.name?" · "+page.name:""),index:i})).filter(option=>option.index!==state.activePage);
    const choices=[...actions,...destinations];
    return <section data-campaign-button-row className="grid min-w-0 grid-cols-2 items-end gap-x-2 gap-y-2 rounded-lg border border-[#C2BACD] p-2 @min-[520px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_56px_56px_78px]">
      <TextBox label={"متن دکمهٔ "+button.caption} value={button.caption} limit={64} multiline={false} stacked displayLabel="متن دکمه" onSave={v=>save({...field,button:{...button,caption:v.trim()}})}/>
      <label className="grid min-w-0 gap-1 text-xs font-medium text-[#575368]">عملکرد
        <select aria-label="عملکرد دکمه" value={button.target} onChange={e=>save({...field,button:{...button,target:e.target.value}})} className="h-8 min-w-0 w-full truncate rounded-lg border border-[#8B8499] bg-[#F0EDF4] px-1.5 text-xs text-ink-900">
          {!choices.some(option=>option.value===button.target)&&<option value={button.target}>مقصد فعلی</option>}
          {choices.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="grid min-w-0 gap-1 text-xs font-medium text-[#575368]">رنگ دکمه<input type="color" aria-label="رنگ دکمه" value={button.color} onChange={e=>save({...field,button:{...button,color:e.target.value}})} className="h-8 w-12 cursor-pointer rounded-lg border border-[#C2BACD] bg-[#F0EDF4] p-0.5"/></label>
      <label className="grid min-w-0 gap-1 text-xs font-medium text-[#575368]">رنگ متن<input type="color" aria-label="رنگ متن دکمه" value={button.ink} onChange={e=>save({...field,button:{...button,ink:e.target.value}})} className="h-8 w-12 cursor-pointer rounded-lg border border-[#C2BACD] bg-[#F0EDF4] p-0.5"/></label>
      <label className="col-span-2 flex h-8 items-center gap-1 text-xs text-[#575368] @min-[520px]:col-span-1" title="بررسی پاسخ‌های الزامی پیش از ادامه"><input type="checkbox" aria-label="بررسی پاسخ‌های الزامی پیش از ادامه" checked={button.validate} onChange={e=>save({...field,button:{...button,validate:e.target.checked}})}/> اعتبارسنجی</label>
    </section>;
  }
  if(field.kind!=="choice") return <div className="flex items-center justify-between rounded-lg bg-[#E3DFE8] px-2 py-1.5 text-xs"><span>{field.label}</span><label className="flex items-center gap-2 text-[#575368]"><input type="checkbox" checked={field.required} onChange={e=>save({...field,required:e.target.checked})}/> ضروری</label></div>;
  return <section className="space-y-2 rounded-lg border border-[#C2BACD] bg-[#E3DFE8] p-2">
    <h3 className="text-sm font-bold text-ink-900">گزینه‌ها</h3>
    <div className="grid gap-1.5 @min-[360px]:grid-cols-2 @min-[660px]:grid-cols-3">{field.options.map((option,i)=><div className="flex min-w-0 items-center gap-0.5" key={i}>
      <div className="min-w-0 flex-1"><TextBox label={"گزینهٔ "+formatNumber(i+1)} value={option} limit={80} multiline={false} number={formatNumber(i+1)}
        onSave={v=>save({...field,options:field.options.map((old,j)=>j===i?v.trim():old)})}/></div>
      <button type="button" aria-label={"حذف گزینهٔ "+formatNumber(i+1)} disabled={field.options.length<=2} className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-[#575368] hover:bg-red-50 hover:text-red-600 disabled:opacity-30" onClick={()=>save({...field,options:field.options.filter((_,j)=>j!==i)})}><Trash2 size={14}/></button>
    </div>)}</div>
    <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" className="flex items-center gap-1 rounded-lg py-1 text-xs font-medium text-brand-700 disabled:opacity-50" disabled={field.options.length>=(field.choiceView?8:30)} onClick={()=>{
      let n=field.options.length+1;
      while(field.options.includes("گزینه "+formatNumber(n)))n++;
      save({...field,options:[...field.options,"گزینه "+formatNumber(n)]});
    }}><Plus size={14}/> افزودن گزینه</button>
    <label className="flex items-center gap-2 text-xs text-[#575368]"><input type="checkbox" checked={field.required} onChange={e=>save({...field,required:e.target.checked})}/> پاسخ الزامی باشد</label></div>
  </section>;
}

const softSecondary="bg-[#E3DFE8]! ring-[#827A91]! hover:bg-[#D8D3E0]!";

const ROLE_TEXT = {
  start:{heading:"اول، مخاطب را دعوت کن",hint:"پیام خوش‌آمدگویی و دکمهٔ ورود به پویش را آماده کن."},
  content:{heading:"این صفحه چه کاری انجام می‌دهد؟",hint:"متن سؤال و پاسخ‌های همین صفحه را تنظیم کن؛ هر صفحه مستقل است."},
  end:{heading:"یک پایان خوب بساز",hint:"پیام پایانی و دکمهٔ دریافت خروجی را آماده کن."}
};

export function FocusedCampaign({onPreview,onAdvanced}:{onPreview:()=>void;onAdvanced:()=>void}){
  const {engine,state,notify}=useEditor();
  const index=state.activePage;
  const page=state.pages[index]?.data;
  const role=page?.flowRole??"start";
  const [templates,setTemplates]=useState(false);
  const [rule,setRule]=useState(false);
  const [busy,setBusy]=useState(false);
  const defaultSection: CampaignSettingsSection = role==="content" && page && focusedPageFields(page,state.posterFields).some(field=>field.kind!=="button")?"question":"text";
  const [section,setSection]=useState<CampaignSettingsSection>(defaultSection);
  const [sidebarOpen,setSidebarOpen]=useState(true);
  const [labelTarget,setLabelTarget]=useState<string|null>(null);
  const [elementCategory,setElementCategory]=useState<ElementCategory>("shape");
  const scroll=useRef<HTMLDivElement>(null);
  const formScroll=useRef<HTMLDivElement>(null);
  const pending=useRef(false);
  useEffect(()=>{setSection(defaultSection);setTemplates(false);setRule(false);scroll.current?.scrollTo({top:0});formScroll.current?.scrollTo({top:0});},[page?.id,defaultSection]);
  useEffect(()=>{formScroll.current?.scrollTo({top:0});setLabelTarget(null);},[state.selection?.layerId,state.selection?.count]);
  useEffect(()=>{formScroll.current?.scrollTo({top:0});},[section]);
  async function run(action:()=>Promise<void>){
    if(pending.current)return;
    pending.current=true;setBusy(true);
    try{await action()}catch(error){notify(error instanceof Error?error.message:"تغییر صفحه انجام نشد.","error")}
    finally{pending.current=false;setBusy(false)}
  }
  if(!page)return null;
  const layers=focusedTextLayers(page), fields=focusedPageFields(page,state.posterFields);
  // Expose the main text first; decorative labels remain an explicit secondary action.
  const primary=layers.filter(layer=>layer.size>=34);
  const allPrimary=primary.length?primary:layers;
  const hasQuestion=role==="content" && allPrimary.length>2 && fields.some(field=>field.kind!=="button");
  const main=hasQuestion?allPrimary.slice(2):allPrimary;
  const controls=fields.filter(field=>field.kind==="button");
  const questions=fields.filter(field=>field.kind!=="button");
  const choiceFields=guidedChoiceFields(page,state.posterFields);
  const n=formatNumber(index+1);
  const questionText=hasQuestion?main:[];
  const textLayers=layers.filter(layer=>!questionText.includes(layer));
  const mainText=allPrimary.filter(layer=>!questionText.includes(layer));
  const extraText=textLayers.filter(layer=>!mainText.includes(layer));
  const selectedField=state.selection?.posterFieldId ? state.posterFields.find(field=>field.id===state.selection?.posterFieldId) : undefined;
  const selection=state.selection;
  const labelMode=Boolean(selection?.canLabel&&selection.layerId===labelTarget);
  const activeSection:CampaignSettingsSection =labelMode?"text":selection?selectedField?.kind==="button"||selection.generatedButton?"button":selectedField?"question":selection.isText?"text":selection.isImage?"media":"elements":section;
  const selectedSection=CAMPAIGN_SETTINGS.find(item=>item.id===activeSection)!;
  const showText=(layer:(typeof layers)[number],label:string,multiline=false)=><TextBox key={layer.id} label={label} value={layer.text} multiline={multiline||layer.text.includes("\n")}
    onSave={value=>{const ok=engine.updateFocusedText(layer.id,value);if(!ok)notify("این متن از طریق ویرایش حرفه‌ای قابل تغییر است.","error");return ok}}/>;
  const addButton=(action:PosterButtonAction)=>{if(!engine.addPosterPreset(action))notify("افزودن دکمه انجام نشد.","error")};
  const addDecorativeProgress=()=>void run(async()=>{
    const w=state.width*.74,h=Math.max(8,state.height*.012),x=(state.width-w)/2,y=state.height*.08,filled=w*(index+1)/state.pages.length;
    await engine.addSerialized([rect(x,y,w,h,"#DDD6FE",{radius:h/2,name:"مسیر نوار پیشرفت"}),rect(x+w-filled,y,filled,h,"#7249D8",{radius:h/2,name:"نوار پیشرفت تزئینی"})]);
  });
  return <div dir="rtl" className="relative flex min-h-0 flex-1 bg-[#DEDBE5]">
      <button type="button" aria-controls="campaign-page-sidebar" aria-expanded={sidebarOpen}
        aria-label={sidebarOpen?"جمع کردن سایدبار صفحات":"باز کردن سایدبار صفحات"}
        title={sidebarOpen?"جمع کردن سایدبار صفحات":"باز کردن سایدبار صفحات"}
        onClick={()=>setSidebarOpen(open=>!open)}
        className="absolute start-3 top-3 z-10 hidden h-8 w-8 items-center justify-center rounded-full text-[#575368] transition-colors hover:bg-[#F0EDF4] hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-700 lg:flex">
        {sidebarOpen?<PanelRightClose size={19}/>:<PanelRightOpen size={19}/>}
      </button>
      <CampaignPageSidebar open={sidebarOpen} pages={state.pages} fields={state.posterFields} activeIndex={index} busy={busy}
        onSelect={target=>{if(target!==index)void run(()=>engine.gotoPage(target))}}
        onAppend={()=>void run(()=>engine.addPage(state.pages.length-2))}
        onMove={(from,to)=>void run(async()=>engine.movePage(from,to))}/>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={scroll} className={`min-w-0 min-h-0 flex-1 overflow-y-auto px-4 py-3 lg:overflow-hidden lg:[container-type:size] ${sidebarOpen?"":"lg:px-14"}`}>
      <div className="mx-auto grid max-w-[1240px] items-start gap-5 lg:gap-2 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,calc((100%_-_16px)/3))] lg:grid-rows-[minmax(0,min(100%,calc(((min(1240px,100cqw)_-_16px)/3_-_2px)/var(--poster-ratio)_+_2px)))] lg:content-center lg:items-stretch" style={{"--poster-ratio":state.width/state.height} as React.CSSProperties}>
        <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#C2BACD] bg-[#E9E6EE] shadow-sm transition-[border-color] lg:min-h-0" style={{borderTopWidth:3,borderTopColor:selectedSection.accent}}>
          <div data-focused-tool-tabs className="shrink-0 border-b border-[#C2BACD] bg-[#E9E6EE]">
            <CampaignSettingsTabs section={activeSection} onChange={next=>{if(next==="text"&&selection?.canLabel&&selection.layerId){setLabelTarget(selection.layerId);formScroll.current?.scrollTo({top:0});return;}setLabelTarget(null);if(next==="elements"&&selection?.elementKind)setElementCategory(selection.elementKind);if(state.selection)engine.deselect();setSection(next)}}/>
          </div>
          <div ref={formScroll} role="tabpanel" id="campaign-settings-panel" aria-labelledby={"campaign-settings-tab-"+activeSection} data-focused-selection-panel={state.selection?"":undefined} className="@container min-h-0 space-y-2 p-2.5 sm:p-3 lg:flex-1 lg:overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#91879F_#E9E6EE]">
            {state.selection?<FocusedSelectionPanel key={state.selection.layerId??"multi"} fieldEditor={selectedField&&!state.selection.locked?<FieldContent key={selectedField.id} field={selectedField}/>:null} isBoundButton={selectedField?.kind==="button"} fieldKind={selectedField?.kind} labelMode={labelMode} onLabelMode={()=>{setLabelTarget(selection?.layerId??null);formScroll.current?.scrollTo({top:0})}} onElementMode={()=>setLabelTarget(null)} onElementLibrary={()=>{if(selection?.elementKind)setElementCategory(selection.elementKind);setLabelTarget(null);engine.deselect();setSection("elements")}} onIndependentText={()=>{setLabelTarget(null);engine.deselect();setSection("text")}} accent={selectedSection.accent} tint={selectedSection.tint} onClose={()=>{setLabelTarget(null);engine.deselect()}} onAdvanced={onAdvanced}/>:<>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex rounded-full px-3 py-1 text-xs font-bold" style={{backgroundColor:selectedSection.tint,color:selectedSection.accent}}>صفحهٔ {n} · {GUIDED_STAGE_LABELS[role]}</span>
              <Button size="sm" variant="secondary" className={softSecondary+" rounded-full!"} disabled={busy} onClick={()=>setTemplates(true)}><LayoutTemplate size={15}/> انتخاب یا تغییر قالب همین صفحه</Button>
            </div>
            {section==="text"&&<>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><h1 className="text-sm font-bold text-ink-900">{role==="content"?"متن‌های همین صفحه":ROLE_TEXT[role].heading}</h1><p className="text-xs leading-5 text-[#575368]">{role==="content"?"عنوان، توضیحات و نوشته‌های تکمیلی را ویرایش کن.":ROLE_TEXT[role].hint}</p></div>
              {mainText.map((layer,i)=>showText(layer,i===0?"عنوان":i===1?"توضیحات":"متن "+formatNumber(i+1),i===1))}
              {extraText.length>0&&<details className="rounded-lg border border-[#C2BACD] px-2 py-1.5"><summary className="cursor-pointer text-sm font-medium">متن‌های تکمیلی</summary><div className="mt-2 space-y-2">{extraText.map((layer,i)=>showText(layer,"متن تکمیلی "+formatNumber(i+1),true))}</div></details>}
              <details className="rounded-lg border border-[#C2BACD] px-2 py-1.5"><summary className="cursor-pointer text-sm font-medium">افزودن متن جدید</summary><div className="mt-2"><TextPanel compact/></div></details>
            </>}
            {section==="question"&&<>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><h1 className="text-sm font-bold text-ink-900">سؤال‌ها و ورودی‌ها</h1><p className="text-xs leading-5 text-[#575368]">صورت سؤال، گزینه‌ها و پاسخ‌های الزامی همین صفحه.</p></div>
              {questionText.map((layer,i)=>showText(layer,i===0?"متن سؤال":"متن سؤال "+formatNumber(i+1)))}
              {questions.map(field=><FieldContent key={field.id} field={field}/>)}
              {!questions.length&&<div className="rounded-xl border border-dashed border-[#C2BACD] p-4 text-sm leading-7 text-[#575368]">این صفحه هنوز سؤال یا ورودی ندارد. {role==="content"?"از انتخاب قالب، یک قالب سؤال آماده انتخاب کن.":"برای افزودن ورودی دلخواه از ویرایش حرفه‌ای استفاده کن."}</div>}
              {choiceFields.length>0&&<Button variant="secondary" className={softSecondary} onClick={()=>setRule(true)}><Workflow size={16}/> شرط مسیر</Button>}
            </>}
            {section==="button"&&<>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><h1 className="text-sm font-bold text-ink-900">دکمه‌های صفحه</h1><p className="text-xs leading-5 text-[#575368]">متن، رنگ و عملکرد دکمه‌ها را تنظیم کن.</p></div>
              {controls.map(field=><FieldContent key={field.id} field={field}/>)}
              {!controls.length&&<p className="rounded-xl border border-dashed border-[#C2BACD] p-3 text-sm text-[#575368]">دکمه‌های طراحی‌شده روی بوم از طریق ویرایش حرفه‌ای قابل تغییرند.</p>}
              <div className="flex flex-wrap gap-1.5">
                {([{id:"next",label:"بعدی"},{id:"previous",label:"قبلی"},{id:"download",label:"دانلود"},{id:"share",label:"اشتراک‌گذاری"},{id:"invite",label:"دعوت"}] as const).map(item=><Button key={item.id} size="sm" variant="secondary" className={softSecondary} disabled={busy} aria-label={"افزودن دکمهٔ "+item.label} onClick={()=>addButton(item.id)}><Plus size={14}/>{item.label}</Button>)}
              </div>
              <Button size="sm" variant="ghost" onClick={onAdvanced}><Pencil size={15}/> ویرایش حرفه‌ای دکمه‌ها</Button>
            </>}
            {section==="media"&&<>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><h1 className="text-sm font-bold text-ink-900">رسانه و تصاویر</h1><p className="text-xs leading-5 text-[#575368]">تصاویر را از کتابخانه انتخاب کن و به همین صفحه اضافه کن.</p></div>
              <div className="w-full"><UploadsPanel compact/></div>
              <p className="text-xs leading-5 text-[#575368]">نمایش متحرک GIF و پخش ویدئو هنوز در خروجی پویش فعال نیست.</p>
            </>}
            {section==="elements"&&<>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><h1 className="text-sm font-bold text-ink-900">المان‌ها و تزئینات</h1><p className="text-xs leading-5 text-[#575368]">شکل، خط، آیکن و اجزای آماده را روی پوستر قرار بده.</p></div>
              <div className="flex flex-wrap gap-1.5"><Button variant="secondary" size="sm" className={softSecondary} disabled={busy} onClick={addDecorativeProgress}><Plus size={14}/> نوار پیشرفت تزئینی</Button>
                {COUNTER_TEMPLATES.map(template=><Button key={template.id} variant="secondary" size="sm" className={softSecondary} disabled={busy} onClick={()=>void run(()=>engine.addSerialized(counterTemplateObjects(template,state.width,state.height)))}><Plus size={14}/>{template.name}</Button>)}
              </div>
              <p className="text-xs text-[#575368]">نوار تزئینی ثابت است و روی بوم قابل ویرایش است.</p>
              <div className="w-full"><ElementsPanel compact initialCategory={elementCategory}/></div>
            </>}
            {section==="background"&&<>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><h1 className="text-sm font-bold text-ink-900">پس‌زمینهٔ صفحه</h1><p className="text-xs leading-5 text-[#575368]">رنگ، طیف رنگی یا تصویر را برای همین صفحه انتخاب کن.</p></div>
              <div className="w-full"><BackgroundPanel compact/></div>
            </>}
            <p className="text-xs leading-5 text-[#575368]">تغییرات در طرح ذخیره می‌شوند.</p>
            </>}
          </div>
        </article>
        <aside className="min-w-0 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:overflow-hidden" aria-label="پیش‌نمایش همین صفحه">
          <div className="lg:flex lg:min-h-0 lg:flex-1 lg:items-center lg:justify-center lg:[container-type:size]">
            <div className="relative mx-auto w-full max-w-[320px] lg:max-w-[min(100%,calc((100cqh_-_2px)*var(--poster-ratio)_+_2px))] overflow-hidden rounded-xl border border-ink-200 shadow-sm" style={{"--poster-ratio":state.width/state.height} as React.CSSProperties}>
            <FocusedLayoutCanvas pageNumber={n} onAdvanced={onAdvanced} busy={busy||templates||rule}/>

          </div>
          </div>
        </aside>
      </div>
      </div>
    <footer className="shrink-0 px-4 pt-1 pb-3">
      <div className="mx-auto flex max-w-[520px] flex-wrap items-center justify-between gap-1 rounded-full border border-[#C2BACD] bg-[#E3DFE8] px-1.5 py-1">
        <Button size="sm" variant="secondary" className={softSecondary+" rounded-full! text-xs!"} disabled={busy||index===0} onClick={()=>void run(()=>engine.gotoPage(index-1))}><ArrowRight size={15}/> قبلی</Button>
        {role==="content" && <Button size="sm" variant="secondary" className={softSecondary+" rounded-full! text-xs!"} disabled={busy} onClick={()=>void run(()=>engine.addPage(index))}><Plus size={15}/> افزودن صفحه</Button>}
        {role==="end"?<Button size="sm" className="rounded-full! text-xs!" disabled={busy} onClick={onPreview}><Eye size={15}/> تست پویش</Button>:<Button size="sm" className="rounded-full! text-xs!" disabled={busy} onClick={()=>void run(()=>engine.gotoPage(index+1))}>بعدی<ArrowLeft size={15}/></Button>}
      </div>
    </footer>
    </div>
    {sidebarOpen && <div aria-hidden="true" className="hidden w-24 shrink-0 2xl:block"/>}
    <Dialog open={templates} onClose={()=>setTemplates(false)} title="قالب همین صفحه" width="max-w-2xl">
      <div className="max-h-[62vh] overflow-y-auto"><p className="mb-3 text-xs leading-6 text-[#575368]">انتخاب قالب، طرح فعلی همین صفحه را جایگزین می‌کند. مسیر و صفحه‌های دیگر باقی می‌مانند.</p><TemplatesPanel onApplied={()=>setTemplates(false)}/></div>
      <Button className="mt-4 w-full" onClick={()=>setTemplates(false)}>بازگشت به صفحه</Button>
    </Dialog>
    {rule&&<GuidedRuleDialog onClose={()=>setRule(false)}/>}
  </div>;
}
