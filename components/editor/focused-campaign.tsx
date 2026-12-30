"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Eye, LayoutTemplate, PanelRightClose, PanelRightOpen, Pencil, Plus, Trash2, Workflow, Pin, PinOff, Type, ListChecks, MousePointerClick, Image, Shapes, Minus, Smile, Wallpaper, Gauge, Hash, Download, Share2, UserPlus, AlignLeft, SlidersHorizontal, X } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FocusedLayoutCanvas, removeFocusedElement } from "./focused-layout-canvas";
import { SelectionActions } from "./selection-actions";
import { PositionPanel } from "./position-panel";
import { VariablesPanel } from "./variables-panel";
import { FocusedSelectionPanel } from "./focused-selection-panel";
import { RibbonDetailsContext, RibbonGroup, RibbonCommand, RibbonMenu } from "./campaign-ribbon";
import { formatNumber } from "@/lib/i18n";
import { focusedTextLayers, focusedPageFields, focusedSentenceLayers } from "@/lib/design/focused-campaign";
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

function FieldContent({field,mode="all",selectedLayer}: {field:PosterField;mode?:"all"|"text"|"background"|"action";selectedLayer?:string}) {
  const {engine,state,notify}=useEditor();
  function save(next:PosterField){
    const checked=posterFieldSchema.safeParse(next);
    if(!checked.success){notify("مقدار معتبر نیست؛ تغییر ذخیره نشد.","error");return false}
    if(state.pages.some(({data:page})=>page.flowRule?.fieldId===field.id && page.flowRule.routes.some(route=>!checked.data.options.includes(route.value)))){
      notify("این گزینه مسیر شرطی دارد؛ ابتدا شرط آن را از تنظیمات بیشتر تغییر بده.","error");return false;
    }
    if(selectedLayer&&checked.data.kind==="button"&&checked.data.button){const ok=engine.updateSelectedButtonField(selectedLayer,checked.data.button);if(!ok)notify("تنظیم دکمه ذخیره نشد.","error");return ok;}
    engine.savePosterField(checked.data);return true;
  }
  if(field.kind==="button" && field.button) {
    const button=field.button;
    const actions=[{value:"next",label:"صفحهٔ بعد"},{value:"previous",label:"صفحهٔ قبل"},{value:"download",label:"دانلود پوستر"},{value:"share",label:"اشتراک‌گذاری"},{value:"invite",label:"دعوت"}];
    const destinations=state.pages.map((page,i)=>({value:page.id,label:"صفحهٔ "+formatNumber(i+1)+(page.name?" · "+page.name:""),index:i})).filter(option=>option.index!==state.activePage);
    const choices=[...actions,...destinations];
    return <section data-campaign-button-row className={`grid min-w-0 grid-cols-2 items-end gap-x-2 gap-y-2 rounded-lg border border-[#C2BACD] p-2 ${mode==="all"?"@min-[520px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_56px_56px_78px]":""}`}>
      {(mode==="all"||mode==="text")&&<TextBox label={"متن دکمهٔ "+button.caption} value={button.caption} limit={64} multiline={false} stacked displayLabel="متن دکمه" onSave={v=>save({...field,button:{...button,caption:v.trim()}})}/>}
      {(mode==="all"||mode==="action")&&<label className="grid min-w-0 gap-1 text-xs font-medium text-[#575368]">عملکرد
        <select aria-label="عملکرد دکمه" value={button.target} onChange={e=>save({...field,button:{...button,target:e.target.value}})} className="h-8 min-w-0 w-full truncate rounded-lg border border-[#8B8499] bg-[#F0EDF4] px-1.5 text-xs text-ink-900">
          {!choices.some(option=>option.value===button.target)&&<option value={button.target}>مقصد فعلی</option>}
          {choices.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>}
      {(mode==="all"||mode==="background")&&<label className="grid min-w-0 gap-1 text-xs font-medium text-[#575368]">رنگ دکمه<input type="color" aria-label="رنگ دکمه" value={button.color} onChange={e=>save({...field,button:{...button,color:e.target.value}})} className="h-8 w-12 cursor-pointer rounded-lg border border-[#C2BACD] bg-[#F0EDF4] p-0.5"/></label>}
      {(mode==="all"||mode==="text")&&<label className="grid min-w-0 gap-1 text-xs font-medium text-[#575368]">رنگ متن<input type="color" aria-label="رنگ متن دکمه" value={button.ink} onChange={e=>save({...field,button:{...button,ink:e.target.value}})} className="h-8 w-12 cursor-pointer rounded-lg border border-[#C2BACD] bg-[#F0EDF4] p-0.5"/></label>}
      {(mode==="all"||mode==="action")&&<label className="col-span-2 flex h-8 items-center gap-1 text-xs text-[#575368] @min-[520px]:col-span-1" title="بررسی پاسخ‌های الزامی پیش از ادامه"><input type="checkbox" aria-label="بررسی پاسخ‌های الزامی پیش از ادامه" checked={button.validate} onChange={e=>save({...field,button:{...button,validate:e.target.checked}})}/> اعتبارسنجی</label>}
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

export function FocusedCampaign({onPreview,onOpenBulk,headerHost}:{onPreview:()=>void;onOpenBulk:()=>void;headerHost?:HTMLDivElement|null}){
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
  const [ribbonOpen,setRibbonOpen]=useState(false);
  const [ribbonPinned,setRibbonPinned]=useState(false);
  const [elementDialog,setElementDialog]=useState<"position"|"variables"|null>(null);
  useEffect(()=>{
    if(!ribbonOpen||ribbonPinned)return;
    function outside(event:PointerEvent){if(event.target instanceof Element&&!event.target.closest("[data-campaign-ribbon],[data-focused-tool-tabs],[data-selection-actions],[data-focused-layout-canvas],[data-campaign-details],[role=dialog],[role=menu],dialog[open]"))setRibbonOpen(false)}
    function escape(event:KeyboardEvent){if(event.key==="Escape"&&!Array.from(document.querySelectorAll("[role=dialog],[role=menu]")).some(el=>el.getClientRects().length))setRibbonOpen(false)}
    document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape)};
  },[ribbonOpen,ribbonPinned]);
  const [selectionTool,setSelectionTool]=useState<CampaignSettingsSection|null>(null);
  const [details,setDetails]=useState<{key:string;title:string}|null>(null);
  const [detailsHost,setDetailsHost]=useState<HTMLDivElement|null>(null);
  const [elementCategory,setElementCategory]=useState<ElementCategory>("shape");
  const scroll=useRef<HTMLDivElement>(null);
  const formScroll=useRef<HTMLDivElement>(null);
  const pending=useRef(false);
  useEffect(()=>{setSection(defaultSection);setSelectionTool(null);setTemplates(false);setRule(false);scroll.current?.scrollTo({top:0});formScroll.current?.scrollTo({top:0});},[page?.id,defaultSection]);
  useEffect(()=>{formScroll.current?.scrollTo({top:0});},[state.selection?.layerId,state.selection?.count]);
  useEffect(()=>{formScroll.current?.scrollTo({top:0});},[section]);
  async function run(action:()=>Promise<void>){
    if(pending.current)return;
    pending.current=true;setBusy(true);
    try{await action()}catch(error){notify(error instanceof Error?error.message:"تغییر صفحه انجام نشد.","error")}
    finally{pending.current=false;setBusy(false)}
  }
  if(!page)return null;
  const layers=focusedTextLayers(page), fields=focusedPageFields(page,state.posterFields), sentences=focusedSentenceLayers(page,state.posterFields);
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
  const selectedSentence=sentences.find(sentence=>sentence.id===state.selection?.layerId);
  const selectedField=state.selection?.posterFieldId ? state.posterFields.find(field=>field.id===state.selection?.posterFieldId) : selectedSentence?.fields[0];
  const selection=state.selection;
  const activeSection:CampaignSettingsSection =selection?(selectionTool??(selectedField?.kind==="button"||selection.generatedButton||selection.clickTarget?"button":selectedField?"question":selection.isText?"text":selection.isImage?"media":"elements")):section;
  const selectedSection=CAMPAIGN_SETTINGS.find(item=>item.id===activeSection)!;
  const showText=(layer:(typeof layers)[number],label:string,multiline=false)=><TextBox key={layer.id} label={label} value={layer.text} multiline={multiline||layer.text.includes("\n")}
    onSave={value=>{const ok=engine.updateFocusedText(layer.id,value);if(!ok)notify("این متن در حال حاضر قابل تغییر نیست.","error");return ok}}/>;
  const showSentence=(sentence:typeof sentences[number])=><div key={sentence.id} className="space-y-1"><TextBox label="متن جمله" value={sentence.text} onSave={value=>{const ok=engine.updateFocusedText(sentence.id,value);if(!ok)notify("نشانگر جای خالی را در متن حفظ کن.","error");return ok}}/><p className="text-xs text-[#575368]">نشانگر … محل {sentence.fields.some(field=>field.kind==="choice")?"انتخاب گزینه":"تایپ پاسخ"} است.</p>{sentence.fields.filter(field=>field.kind==="choice"&&field.choiceView!=="checkboxes"&&sentence.text.includes("…")).map(field=><Button key={field.id} size="sm" variant="secondary" onClick={()=>{if(engine.convertInlineChoiceToTyping(sentence.id,field.id))notify("جای خالی به تایپ مستقیم تبدیل شد.");else notify("این پاسخ در مسیر یا جای دیگری استفاده شده؛ ابتدا اتصال آن را جدا کن.","error")}}>تبدیل به تایپ مستقیم</Button>)}</div>;
  const addButton=(action:PosterButtonAction)=>{if(!engine.addPosterPreset(action))notify("افزودن دکمه انجام نشد.","error")};
  const addDecorativeProgress=()=>void run(async()=>{
    const w=state.width*.74,h=Math.max(8,state.height*.012),x=(state.width-w)/2,y=state.height*.08,filled=w*(index+1)/state.pages.length;
    await engine.addSerialized([rect(x,y,w,h,"#DDD6FE",{radius:h/2,name:"مسیر نوار پیشرفت"}),rect(x+w-filled,y,filled,h,"#7249D8",{radius:h/2,name:"نوار پیشرفت تزئینی"})]);
  });
  const buttonPresets=()=>([{id:"next",label:"بعدی",icon:ArrowLeft},{id:"previous",label:"قبلی",icon:ArrowRight},{id:"download",label:"دانلود",icon:Download},{id:"share",label:"اشتراک‌گذاری",icon:Share2},{id:"invite",label:"دعوت",icon:UserPlus}] as const).map(item=><RibbonCommand key={item.id} label={"افزودن "+item.label} Icon={item.icon} disabled={busy} onClick={()=>addButton(item.id)}/>);
  const decorationPresets=()=> <><RibbonCommand label="نوار پیشرفت" Icon={Gauge} disabled={busy} onClick={addDecorativeProgress}/>{COUNTER_TEMPLATES.map(template=><RibbonCommand key={template.id} label={template.name} Icon={Hash} disabled={busy} onClick={()=>void run(()=>engine.addSerialized(counterTemplateObjects(template,state.width,state.height)))}/>)}</>;
  return <RibbonDetailsContext.Provider value={{active:details?.key??null,open:(key,title)=>setDetails({key,title}),updateTitle:title=>setDetails(old=>old&&old.title!==title?{...old,title}:old),host:detailsHost}}><div dir="rtl" className="relative flex min-h-0 flex-1 flex-col bg-[#DEDBE5]">

    <div className="relative flex min-h-0 flex-1">
      <button type="button" aria-controls="campaign-page-sidebar" aria-expanded={sidebarOpen}
        aria-label={sidebarOpen?"جمع کردن سایدبار صفحات":"باز کردن سایدبار صفحات"}
        title={sidebarOpen?"جمع کردن سایدبار صفحات":"باز کردن سایدبار صفحات"}
        onClick={()=>setSidebarOpen(open=>!open)}
        className={`absolute top-3 z-30 hidden h-8 w-7 items-center justify-center rounded-s-lg border border-[#C2BACD] bg-[#E3DFE8] text-[#575368] shadow-sm transition-colors hover:bg-[#F0EDF4] hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-700 lg:flex ${sidebarOpen?"right-[calc(15rem+12px)] 2xl:right-[292px]":"right-3 rounded-lg"}`}>
        {sidebarOpen?<PanelRightClose size={19}/>:<PanelRightOpen size={19}/>}
      </button>
      <CampaignPageSidebar open={sidebarOpen} pages={state.pages} fields={state.posterFields} activeIndex={index} width={state.width} height={state.height} busy={busy}
        onSelect={target=>{if(target!==index)void run(()=>engine.gotoPage(target))}}
        onAppend={()=>void run(()=>engine.addPage(state.pages.length-2))}
        onMove={(from,to)=>void run(async()=>engine.movePage(from,to))}/>
    <div className={`relative flex min-h-0 min-w-0 flex-1 flex-col [--center-shift:0px] ${sidebarOpen&&!details?"lg:[--center-shift:calc(7.5rem+6px)] 2xl:[--center-shift:calc(8.75rem+6px)]":!sidebarOpen&&details?"lg:[--center-shift:-7px]":""}`}>
    {headerHost&&createPortal(<div data-focused-tool-tabs className="flex min-w-0 w-full items-center justify-center gap-1">
      <div className="min-w-0 overflow-hidden"><CampaignSettingsTabs section={activeSection} appearance="header" expanded={ribbonOpen} onChange={next=>{if(next===activeSection){setSelectionTool(next);setRibbonOpen(open=>!open);return;}setRibbonOpen(true);setSection(next);setSelectionTool(next);if(selection){engine.finishTextEditing();formScroll.current?.scrollTo({top:0});}}}/></div>
      <button type="button" aria-label="انتخاب قالب" title="انتخاب قالب همین صفحه" disabled={busy} onClick={()=>setTemplates(true)} className="flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"><LayoutTemplate size={16}/> <span className="hidden xl:inline">قالب</span></button>
      <button type="button" aria-controls="campaign-settings-panel" aria-expanded={ribbonOpen} aria-label={ribbonOpen?"جمع کردن نوار ابزار":"باز کردن نوار ابزار"} onClick={()=>setRibbonOpen(open=>!open)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white">{ribbonOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</button>
    </div>,headerHost)}
        <article data-campaign-ribbon className={`min-w-0 rounded-xl border border-[#C2BACD] bg-[#F4F1F6] shadow-md transition-[border-color] ${ribbonPinned?"relative mx-3 mt-3 shrink-0":"absolute inset-x-3 top-3 z-20"} ${ribbonOpen?"":"hidden"}`} style={{borderTopWidth:2,borderTopColor:selectedSection.accent}}>
          <div ref={formScroll} role="tabpanel" id="campaign-settings-panel" aria-labelledby={"campaign-settings-tab-"+activeSection} data-focused-selection-panel={state.selection?"":undefined} className={`@container relative min-h-0 overflow-x-auto overflow-y-auto overscroll-contain px-1.5 py-1 pe-10 [scrollbar-width:thin] [scrollbar-color:#91879F_#F4F1F6] ${ribbonOpen?"max-h-[36vh] lg:h-[100px] lg:max-h-none":"hidden"}`}>
            {state.selection?<FocusedSelectionPanel key={state.selection.layerId??"multi"} section={activeSection} fieldEditor={selectedSentence&&!state.selection.locked?<>{showSentence(selectedSentence)}{selectedSentence.fields.map(field=><FieldContent key={field.id} field={field}/>)}</>:selectedField&&selectedField.kind!=="button"&&!state.selection.locked?<FieldContent key={selectedField.id} field={selectedField}/>:null} buttonEditor={selectedField?.kind==="button"&&!state.selection.locked&&selection?.layerId?(mode)=><FieldContent key={selectedField.id+":"+mode} field={selectedField} mode={mode} selectedLayer={selection.layerId}/>:undefined} fieldKind={selectedField?.kind} onChangeSection={setSelectionTool} onClose={()=>{engine.deselect();setSelectionTool(null)}} onOpenBulk={onOpenBulk}/>:<>
            <div className="flex min-h-[82px] min-w-max items-stretch">
            <div className={section==="text"?"contents":"hidden"}>
              <RibbonGroup detailId="context-text" label="متن صفحه" className="w-[620px]" detailsWidth="w-[540px]!" details={<>{textLayers.map((layer,i)=>showText(layer,i===0?"عنوان":i===1?"توضیحات":"متن "+formatNumber(i+1),true))}{!textLayers.length&&<p className="text-xs text-ink-500">هنوز متنی در صفحه نیست.</p>}</>}>
                <div className="grid min-w-0 flex-1 grid-cols-2 items-start gap-2">
                  {mainText.slice(0,2).map((layer,i)=>showText(layer,i===0?"عنوان":"توضیحات",false))}
                  {!mainText.length&&<p className="text-xs text-[#625B71]">برای افزودن متن، از ابزار روبه‌رو استفاده کن.</p>}
                </div>
              </RibbonGroup>
              <RibbonGroup label="افزودن و سبک متن" details={<TextPanel compact/>}>
                <RibbonMenu label="افزودن متن" Icon={Type}><TextPanel compact/></RibbonMenu>
                {(extraText.length>0||mainText.length>2)&&<RibbonMenu label="متن‌های دیگر" Icon={AlignLeft} width="w-[420px]!"><div className="space-y-2">{[...mainText.slice(2),...extraText].map((layer,i)=>showText(layer,"متن "+formatNumber(i+1),true))}</div></RibbonMenu>}
              </RibbonGroup>
            </div>
            <div className={section==="question"?"contents":"hidden"}>
              <RibbonGroup label="سؤال و ورودی" detailsWidth="w-[520px]!" details={<><Button size="sm" variant="secondary" disabled={busy} onClick={()=>setTemplates(true)}><LayoutTemplate size={16}/> قالب سؤال</Button>{questionText.map((layer,i)=>showText(layer,"متن سؤال "+formatNumber(i+1),true))}{sentences.map(showSentence)}{questions.map(field=><FieldContent key={field.id} field={field}/>)}</>}>
                <RibbonCommand label="قالب سؤال" Icon={LayoutTemplate} disabled={busy} onClick={()=>setTemplates(true)}/>
                {questionText.length>0&&<RibbonMenu label="متن سؤال" Icon={Type} width="w-[420px]!">{questionText.map((layer,i)=>showText(layer,i===0?"متن سؤال":"متن سؤال "+formatNumber(i+1)))}</RibbonMenu>}
                {sentences.length>0&&<RibbonMenu label="جای خالی" Icon={Type} width="w-[420px]!">{sentences.map(showSentence)}</RibbonMenu>}
                {questions.length>0&&<RibbonMenu label="گزینه‌ها و پاسخ" Icon={ListChecks} width="w-[520px]!">{questions.map(field=><FieldContent key={field.id} field={field}/>)}</RibbonMenu>}
              </RibbonGroup>
              <RibbonGroup label="منطق و مسیر" details={<Button size="sm" disabled={!choiceFields.length||busy} onClick={()=>setRule(true)}><Workflow size={16}/> ویرایش شرط مسیر</Button>}>
                <RibbonCommand label="شرط مسیر" Icon={Workflow} disabled={!choiceFields.length||busy} onClick={()=>setRule(true)}/>
              </RibbonGroup>
              {!questions.length&&<RibbonGroup label="راهنما" className="w-56"><p className="py-2 text-xs leading-5 text-[#625B71]">این صفحه هنوز سؤال ندارد. از قالب سؤال استفاده کن.</p></RibbonGroup>}
            </div>
            <div className={section==="button"?"contents":"hidden"}>
              <RibbonGroup label="افزودن دکمه" details={<><p className="text-xs text-ink-500">نوع عملکرد دکمه را انتخاب کن؛ سپس آن را روی بوم تنظیم کن.</p><div className="flex flex-wrap gap-1">{buttonPresets()}</div></>}>
                {buttonPresets()}
              </RibbonGroup>
              <RibbonGroup label="تنظیمات دکمه" detailsWidth="w-[660px]!" details={<>{controls.map(field=><FieldContent key={field.id} field={field}/>)}{!controls.length&&<p className="text-xs text-ink-500">این صفحه دکمه‌ای ندارد. ابتدا یک دکمه اضافه کن.</p>}</>}>
                {controls.length>0&&<RibbonMenu label="دکمه‌های صفحه" Icon={MousePointerClick} width="w-[620px]!">{controls.map(field=><FieldContent key={field.id} field={field}/>)}</RibbonMenu>}
                {!controls.length&&<p className="py-2 text-xs text-[#625B71]">برای ویرایش دکمه، آن را روی بوم انتخاب کن.</p>}
              </RibbonGroup>
            </div>
            <div className={section==="media"?"contents":"hidden"}>
              <RibbonGroup label="تصاویر و رسانه" details={<UploadsPanel compact/>}>
                <RibbonMenu label="کتابخانه تصاویر" Icon={Image} width="w-[420px]!"><UploadsPanel compact/></RibbonMenu>
              </RibbonGroup>
              <RibbonGroup label="راهنما" className="w-[250px]"><p className="py-2 text-xs leading-5 text-[#625B71]">افزودن تصویر به صفحه. پخش متحرک GIF و ویدئو هنوز فعال نیست.</p></RibbonGroup>
            </div>
            <div className={section==="elements"?"contents":"hidden"}>
              <RibbonGroup label="شکل و تصویرسازی" detailsWidth="w-[500px]!" details={<ElementsPanel compact gallery initialCategory={elementCategory}/>}>
                <RibbonMenu label="شکل‌ها" Icon={Shapes} width="w-[360px]!"><ElementsPanel compact gallery initialCategory="shape"/></RibbonMenu>
                <RibbonMenu label="خط‌ها" Icon={Minus} width="w-[360px]!"><ElementsPanel compact gallery initialCategory="line"/></RibbonMenu>
                <RibbonMenu label="آیکون‌ها" Icon={Smile} width="w-[460px]!"><ElementsPanel compact gallery initialCategory="icon"/></RibbonMenu>
              </RibbonGroup>
              <RibbonGroup label="تزئینات و شمارنده" details={<><p className="text-xs text-ink-500">قالب تزئینی موردنظر را برای همین صفحه انتخاب کن.</p><div className="flex flex-wrap gap-1">{decorationPresets()}</div></>}>
                {decorationPresets()}
              </RibbonGroup>
            </div>
            <div className={section==="background"?"contents":"hidden"}>
              <RibbonGroup detailId="context-background" label="پس‌زمینه صفحه" details={<BackgroundPanel compact/>}>
                <RibbonMenu label="رنگ و تصویر" Icon={Wallpaper} width="w-[440px]!"><BackgroundPanel compact/></RibbonMenu>
              </RibbonGroup>
            </div>
            </div>
            </>}
          </div>
          <button type="button" aria-label={ribbonPinned?"آزاد کردن نوار ابزار":"ثابت کردن نوار ابزار"} title={ribbonPinned?"آزاد کردن نوار ابزار":"ثابت کردن نوار ابزار"} aria-pressed={ribbonPinned} onClick={()=>setRibbonPinned(pinned=>!pinned)} className="absolute end-2 bottom-2 z-10 flex h-7 w-7 items-center justify-center rounded-md bg-[#F4F1F6] text-[#625B71] hover:bg-[#E3DAF8] focus-visible:outline-2 focus-visible:outline-brand-600">{ribbonPinned?<PinOff size={16}/>:<Pin size={16}/>}</button>
        </article>
      <div ref={scroll} className="min-w-0 min-h-0 flex-1 overflow-y-auto px-4 py-3 lg:overflow-hidden">
        <aside className="min-w-0 w-full lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:overflow-hidden" aria-label="پیش‌نمایش همین صفحه">
          <div className="lg:flex lg:min-h-0 lg:flex-1 lg:items-center lg:justify-center lg:[container-type:size]">
            <div className="relative mx-auto w-full max-w-[320px] lg:translate-x-[var(--center-shift)] lg:max-w-[min(100%,calc((100cqh_-_2px)*var(--poster-ratio)_+_2px))] overflow-hidden rounded-xl border border-ink-200 shadow-sm" style={{"--poster-ratio":state.width/state.height} as React.CSSProperties}>
            <FocusedLayoutCanvas pageNumber={n} busy={busy||templates||rule||Boolean(elementDialog)}/>

          </div>
          </div>
        </aside>
        {state.selection&&!busy&&!templates&&!rule&&!elementDialog&&( <SelectionActions focused workspaceRef={scroll} onDelete={()=>removeFocusedElement(engine,notify)} positionOpen={false} onTogglePosition={()=>setElementDialog("position")} onManageVariables={()=>setElementDialog("variables")}/> )}
      </div>
    <footer className="shrink-0 px-4 pt-1 pb-3">
      <div className="mx-auto flex max-w-[520px] lg:translate-x-[var(--center-shift)] flex-wrap items-center justify-between gap-1 rounded-full border border-[#C2BACD] bg-[#E3DFE8] px-1.5 py-1">
        <Button size="sm" variant="secondary" className={softSecondary+" rounded-full! text-xs!"} disabled={busy||index===0} onClick={()=>void run(()=>engine.gotoPage(index-1))}><ArrowRight size={15}/> قبلی</Button>
        {role==="content" && <Button size="sm" variant="secondary" className={softSecondary+" rounded-full! text-xs!"} disabled={busy} onClick={()=>void run(()=>engine.addPage(index))}><Plus size={15}/> افزودن صفحه</Button>}
        {role==="end"?<Button size="sm" className="rounded-full! text-xs!" disabled={busy} onClick={onPreview}><Eye size={15}/> تست پویش</Button>:<Button size="sm" className="rounded-full! text-xs!" disabled={busy} onClick={()=>void run(()=>engine.gotoPage(index+1))}>بعدی<ArrowLeft size={15}/></Button>}
      </div>
    </footer>
    </div>
    {details&&<aside id="campaign-details-panel" data-campaign-details dir="rtl" aria-label="تنظیمات تکمیلی" className="absolute left-3 top-3 bottom-3 z-30 flex w-[min(320px,calc(100vw-24px))] min-h-0 shrink-0 flex-col overflow-hidden rounded-xl border border-[#C2BACD] bg-[#F4F1F6] shadow-lg lg:static lg:my-3 lg:me-3 lg:w-[300px] 2xl:w-[340px]"><div className="flex shrink-0 items-center justify-between border-b border-[#C2BACD] px-3 py-2"><h2 className="text-sm font-bold text-ink-800">{details.title}</h2><button type="button" aria-label="بستن تنظیمات تکمیلی" onClick={()=>setDetails(null)} className="rounded-md p-1 text-[#625B71] hover:bg-[#E3DAF8]"><X size={18}/></button></div><div className="min-h-0 flex-1 overflow-y-auto p-3"><div ref={setDetailsHost} className="peer @container space-y-3"/><p className="hidden peer-empty:block text-xs leading-6 text-ink-500">برای نمایش تنظیمات متناسب با انتخاب فعلی، فلش گروه موردنظر را بزن.</p></div></aside>}
    </div>
    <Dialog open={templates} onClose={()=>setTemplates(false)} title="قالب همین صفحه" width="max-w-2xl">
      <div className="max-h-[62vh] overflow-y-auto"><p className="mb-3 text-xs leading-6 text-[#575368]">انتخاب قالب، طرح فعلی همین صفحه را جایگزین می‌کند. مسیر و صفحه‌های دیگر باقی می‌مانند.</p><TemplatesPanel onApplied={()=>setTemplates(false)}/></div>
      <Button className="mt-4 w-full" onClick={()=>setTemplates(false)}>بازگشت به صفحه</Button>
    </Dialog>
    <Dialog open={elementDialog==="position"} onClose={()=>setElementDialog(null)} title="اندازه و موقعیت المان" width="max-w-lg"><div className="max-h-[70vh] overflow-y-auto"><PositionPanel compact/></div></Dialog>
    <Dialog open={elementDialog==="variables"} onClose={()=>setElementDialog(null)} title="متغیرهای طرح" width="max-w-lg"><div className="max-h-[70vh] overflow-y-auto"><VariablesPanel onOpenBulk={()=>{setElementDialog(null);onOpenBulk()}}/></div></Dialog>
    {rule&&<GuidedRuleDialog onClose={()=>setRule(false)}/>}
  </div></RibbonDetailsContext.Provider>;
}
