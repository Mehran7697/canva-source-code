"use client";

import { useState, useEffect, type ReactNode } from "react";
import { SlidersHorizontal, Braces, Type, Plus, Shapes, Image, ListChecks, MousePointerClick, Move, ArrowRight, Palette, Wallpaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "./editor-context";
import { SelectionInspector } from "./selection-inspector";
import { ContextToolbar } from "./context-toolbar";
import { PositionPanel } from "./position-panel";
import { PosterFieldBinding } from "./poster-field-binding";
import { VariablesPanel } from "./variables-panel";
import { ColorPicker } from "./color-picker";
import { ElementsPanel, UploadsPanel, TextPanel } from "./panels";
import { POSTER_BUTTON_ACTIONS } from "@/lib/design/navigation";
import { formatNumber } from "@/lib/i18n";
import type { PosterField } from "@/lib/design/types";
import { removeFocusedElement } from "./focused-layout-canvas";
import { RibbonGroup, RibbonCommand, RibbonMenu } from "./campaign-ribbon";
import type { CampaignSettingsSection } from "./campaign-settings-tabs";

export function FocusedSelectionPanel({section,fieldEditor,buttonEditor,fieldKind,onChangeSection,onClose,onOpenBulk}:{
  section:CampaignSettingsSection;fieldEditor:ReactNode;buttonEditor?:(mode:"text"|"background"|"action")=>ReactNode;fieldKind?:PosterField["kind"];
  onChangeSection:(section:CampaignSettingsSection)=>void;onClose:()=>void;onOpenBulk:()=>void;
}){
  const {engine,state,notify}=useEditor();
  const sel=state.selection;
  const [variablesOpen,setVariablesOpen]=useState(false);
  const [labelDraft,setLabelDraft]=useState(sel?.elementLabel?.text??"");
  useEffect(()=>setLabelDraft(sel?.elementLabel?.text??""),[sel?.elementLabel?.text,sel?.layerId]);
  if(!sel)return null;
  const isButton=fieldKind==="button"||Boolean(sel.generatedButton||sel.clickTarget);
  const name=sel.isMulti?"چند المان":isButton?"دکمه":fieldKind?"ورودی":sel.isText?"متن":sel.isImage?"تصویر":sel.elementKind==="icon"?"آیکون":sel.isLine?"خط":sel.elementKind==="shape"?"شکل":sel.isGroup?"گروه":"المان";
  const layerId=!sel.locked&&!sel.isMulti?sel.layerId:undefined;
  const boundButton=state.posterFields.find(f=>f.id===sel.posterFieldId&&f.kind==="button")?.button;
  const tool=(id:CampaignSettingsSection)=>section===id?"contents":"hidden";
  const note=(text:string)=><p className="max-w-64 py-2 text-xs leading-5 text-ink-500">{text}</p>;
  const updateLabel=()=>{if(layerId&&labelDraft!==(sel.elementLabel?.text??""))engine.setSelectedElementLabel(layerId,{text:labelDraft})};
  const labelControls=()=> <div className="w-full space-y-2">
    <label className="flex items-center gap-2 text-xs font-medium">متن روی {name}<input aria-label={"متن روی "+name} maxLength={100} value={labelDraft} onChange={event=>setLabelDraft(event.target.value)} onBlur={updateLabel} onKeyDown={event=>{if(event.key==="Enter")event.currentTarget.blur()}} placeholder="متن دلخواه" className="h-8 min-w-0 flex-1 rounded-md border border-[#8B8499] bg-[#F0EDF4] px-2 text-sm"/><Button size="sm" variant="secondary" onClick={updateLabel}>اعمال</Button></label>
    {sel.elementLabel&&layerId&&<div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs">رنگ متن<input type="color" aria-label="رنگ متن روی المان" value={/^#[0-9a-f]{6}$/i.test(sel.elementLabel.color)?sel.elementLabel.color:"#111827"} onChange={event=>engine.setSelectedElementLabel(layerId,{color:event.target.value})} className="h-8 w-12 rounded-md border border-[#C2BACD]"/></label><label className="flex items-center gap-2 text-xs">اندازهٔ متن<input type="number" aria-label="اندازهٔ متن روی المان" min={8} max={800} key={sel.elementLabel.fontSize} defaultValue={Math.round(sel.elementLabel.fontSize)} onBlur={event=>engine.setSelectedElementLabel(layerId,{fontSize:Number(event.currentTarget.value)})} className="h-8 w-20 rounded-md border border-[#8B8499] bg-[#F0EDF4] px-2"/></label><Button size="sm" variant="ghost" onClick={()=>engine.setSelectedElementLabel(layerId,{text:""})}>حذف متن</Button></div>}
  </div>;
  const binding=()=>layerId?<><PosterFieldBinding compact key={layerId+":"+sel.posterFieldId} layerId={layerId} pageId={state.pages[state.activePage]?.id} onClose={()=>{}} onManage={()=>setVariablesOpen(true)}/>{variablesOpen&&<VariablesPanel onOpenBulk={onOpenBulk}/>}</>:note("برای اتصال متغیر، یک المان بدون قفل انتخاب کن.");
  const formatting=(expanded=false)=><ContextToolbar compact expanded={expanded} onOpenBackground={()=>onChangeSection("background")} onDelete={()=>removeFocusedElement(engine,notify)}/>;
  const actionControls=()=> {
    const blocked=sel.locked||Boolean(sel.posterFieldId||sel.posterTextInput||sel.posterTextBindings?.length)||sel.isMulti&&!sel.canGroup;
    const items=[...POSTER_BUTTON_ACTIONS.map(([value,label])=>({value,label})),...state.pages.map((page,i)=>({value:page.id,label:"صفحهٔ "+formatNumber(i+1)+(page.name?" · "+page.name:"")})).filter((_,i)=>i!==state.activePage)];
    return <div className="w-full space-y-2">
      {sel.isMulti&&note("انتخاب چند المان به یک ناحیهٔ کلیک‌پذیر تبدیل می‌شود.")}
      {blocked?note("برای تبدیل، ابتدا قفل یا اتصال ورودی این المان را بردار."): <>
      <label className="flex items-center gap-2 text-xs font-medium">{isButton?"عملکرد دکمه":"تبدیل به دکمه"}<select aria-label="عملکرد المان انتخاب‌شده" value={sel.clickTarget??""} onChange={e=>{const target=e.target.value;if(!engine.setFocusedInteraction(target,target!=="previous"&&target!=="invite"))notify("تبدیل این المان ممکن نیست.","error");else notify(target?"المان به ناحیهٔ کلیک‌پذیر تبدیل شد.":"عملکرد دکمه حذف شد.")}} className="h-8 min-w-0 flex-1 rounded border border-ink-200 bg-white px-2 text-xs"><option value="">بدون عملکرد</option>{items.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      {sel.clickTarget&&<label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(sel.checkInputs)} onChange={e=>engine.setFocusedInteraction(sel.clickTarget!,e.target.checked)}/> بررسی پاسخ‌های الزامی پیش از ادامه</label>}
      </>}
    </div>;
  };
  const buttonText=()=>buttonEditor?buttonEditor("text"):sel.generatedButton&&layerId?<div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-1 text-xs">متن دکمه<input aria-label="متن دکمه" defaultValue={sel.generatedButton.caption} key={sel.generatedButton.caption} onBlur={e=>engine.setSelectedButtonAppearance(layerId,{caption:e.target.value})} className="h-8 rounded border border-ink-200 px-2"/></label><input type="color" aria-label="رنگ متن دکمه" value={sel.generatedButton.ink} onChange={e=>engine.setSelectedButtonAppearance(layerId,{ink:e.target.value})}/></div>:sel.isText&&!sel.posterTextInput?<SelectionInspector compact/>:sel.canLabel&&layerId?labelControls():fieldEditor??note("این المان متنی ندارد. برای افزودن متن مستقل، گزینهٔ افزودن متن را انتخاب کن.");
  const background=()=>buttonEditor?buttonEditor("background"):sel.generatedButton&&layerId?<ColorPicker value={sel.fill} onChange={color=>engine.setSelectedButtonAppearance(layerId,{color})} solidOnly/>:<ColorPicker value={sel.isText||sel.isImage?sel.background:sel.isLine?sel.stroke:sel.fill} allowNone={sel.isText||sel.isImage||!sel.isLine} onChange={color=>{if(sel.isText||sel.isImage)engine.setSelectedObjectBackground(color);else if(sel.elementKind==="icon")engine.setSelectedIconColor(color);else if(sel.isLine)engine.updateSelection({stroke:color});else engine.updateSelection({fill:color})}}/>;
  const appearance=()=> <div className="space-y-3">{buttonEditor&&boundButton&&layerId?<ColorPicker value={boundButton.color} solidOnly onChange={color=>engine.updateSelectedButtonField(layerId,{color})}/>:background()}<label className="block text-xs">شفافیت {formatNumber(Math.round(sel.opacity*100))}٪<input aria-label="شفافیت المان" type="range" min={0} max={100} value={Math.round(sel.opacity*100)} onChange={e=>engine.updateSelection({opacity:Number(e.target.value)/100})} className="block w-full accent-brand-600"/></label>{sel.radius!==null&&<label className="block text-xs">گردی گوشه‌ها<input aria-label="گردی گوشه‌ها" type="range" min={0} max={Math.max(1,Math.round(Math.min(sel.box.width,sel.box.height)/2))} value={sel.radius} onChange={e=>engine.updateSelection({radius:Number(e.target.value)})} className="block w-full accent-brand-600"/></label>}</div>;
  return <section aria-label="تنظیمات المان انتخاب‌شده" className="flex min-h-[82px] min-w-max items-stretch">
    <RibbonGroup label={"انتخاب: "+name}><RibbonCommand label="بازگشت به صفحه" Icon={ArrowRight} onClick={onClose}/></RibbonGroup>
    {sel.locked?note("این المان قفل است. ابتدا قفل آن را از نوار شناور باز کن."): <>
    <div className={tool("text")}>
      <RibbonGroup detailId="context-text" label={"متن "+name} className="w-[360px]" details={buttonText()}><div className="min-w-0 flex-1">{buttonText()}</div></RibbonGroup>
      {sel.isText&&!isButton&&<RibbonGroup label="فونت و قالب‌بندی" className="w-[min(500px,38vw)]" details={formatting(true)}><div className="min-w-0 flex-1">{formatting()}</div></RibbonGroup>}
      <RibbonGroup label="متن مستقل" details={<TextPanel compact/>}><RibbonMenu label="افزودن متن مستقل" Icon={Type}><TextPanel compact/></RibbonMenu></RibbonGroup>
    </div>
    <div className={tool("button")}>
      <RibbonGroup label="عملکرد المان" className="w-[380px]" details={buttonEditor?buttonEditor("action"):actionControls()}><div className="min-w-0 flex-1">{buttonEditor?buttonEditor("action"):actionControls()}</div></RibbonGroup>
      <RibbonGroup label="متغیر دکمه" details={binding()}><RibbonMenu label="اتصال متغیر" Icon={Braces}>{binding()}</RibbonMenu></RibbonGroup>
      {isButton&&<RibbonGroup label="ویرایش دکمه" details={<>{buttonText()}{appearance()}</>}><RibbonCommand label="متن دکمه" Icon={Type} onClick={()=>onChangeSection("text")}/><RibbonCommand label="پس‌زمینه دکمه" Icon={Palette} onClick={()=>onChangeSection("background")}/></RibbonGroup>}
    </div>
    <div className={tool("question")}>
      <RibbonGroup label="سؤال و ورودی المان" details={fieldEditor??binding()}><RibbonMenu label="تنظیم ورودی همین المان" Icon={ListChecks} width="w-[520px]!">{fieldEditor??binding()}</RibbonMenu></RibbonGroup>
      <RibbonGroup label="اتصال ورودی" details={binding()}><RibbonMenu label="متغیر و پاسخ" Icon={Braces}>{binding()}</RibbonMenu></RibbonGroup>
    </div>
    <div className={tool("background")}>
      <RibbonGroup detailId="context-background" label={"پس‌زمینه "+name} className={buttonEditor?"w-[210px]":""} details={appearance()}>{buttonEditor?<div className="min-w-0 flex-1">{background()}</div>:<RibbonMenu label={sel.isLine?"رنگ خط":sel.elementKind==="icon"?"رنگ آیکون":"رنگ پس‌زمینه المان"} Icon={Wallpaper}>{background()}</RibbonMenu>}</RibbonGroup>
      <RibbonGroup label="ظاهر المان" details={appearance()}><RibbonMenu label="شفافیت و گوشه‌ها" Icon={SlidersHorizontal}>{appearance()}</RibbonMenu></RibbonGroup>
    </div>
    <div className={tool("media")}>
      {sel.isImage&&<RibbonGroup label="ویرایش تصویر انتخاب‌شده" className="w-[min(460px,40vw)]" details={formatting(true)}><div className="min-w-0 flex-1">{formatting()}</div></RibbonGroup>}
      <RibbonGroup label={sel.isImage?"جایگزینی تصویر":"افزودن رسانه"} details={<UploadsPanel compact replaceSelected={sel.isImage}/>}><RibbonMenu label={sel.isImage?"جایگزین کردن تصویر":"تصویر مستقل"} Icon={Image} width="w-[420px]!"><UploadsPanel compact replaceSelected={sel.isImage}/></RibbonMenu></RibbonGroup>
    </div>
    <div className={tool("elements")}>
      <RibbonGroup label="ظاهر و قالب‌بندی" className="w-[min(500px,42vw)]" details={formatting(true)}><div className="min-w-0 flex-1">{formatting()}</div></RibbonGroup>
      <RibbonGroup label="کتابخانه المان‌ها" details={<ElementsPanel compact gallery initialCategory={sel.elementKind??"shape"}/>}>
        <RibbonMenu label="افزودن المان مستقل" Icon={Shapes} width="w-[460px]!"><ElementsPanel compact gallery initialCategory={sel.elementKind??"shape"}/></RibbonMenu>
        {sel.canLabel&&<RibbonCommand label={"متن روی "+name} Icon={Type} onClick={()=>onChangeSection("text")}/>}
      </RibbonGroup>
    </div>
    <RibbonGroup label="چیدمان و اتصال" details={<><PositionPanel compact/>{binding()}</>}>
      <RibbonMenu label="اندازه و موقعیت" Icon={Move} width="w-[440px]!"><PositionPanel compact/></RibbonMenu>
      {layerId&&<RibbonMenu label="متغیر و عملکرد" Icon={Braces} width="w-[420px]!">{binding()}</RibbonMenu>}
    </RibbonGroup></>}
  </section>;
}
