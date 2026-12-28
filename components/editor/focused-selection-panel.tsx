"use client";

import { useState, useEffect, type ReactNode } from "react";
import { SlidersHorizontal, X, Braces, Type, Plus, Shapes, Image, ListChecks, MousePointerClick, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditor } from "./editor-context";
import { SelectionInspector } from "./selection-inspector";
import { ContextToolbar } from "./context-toolbar";
import { PositionPanel } from "./position-panel";
import { PosterFieldBinding } from "./poster-field-binding";
import { VariablesPanel } from "./variables-panel";
import type { PosterField } from "@/lib/design/types";
import { removeFocusedElement } from "./focused-layout-canvas";

export function FocusedSelectionPanel({fieldEditor,isBoundButton,fieldKind,accent,tint,onClose,onAdvanced,labelMode,onLabelMode,onElementMode,onElementLibrary,onIndependentText}:{
  fieldEditor:ReactNode; isBoundButton:boolean; fieldKind?:PosterField["kind"]; accent:string; tint:string; labelMode:boolean; onLabelMode:()=>void; onElementMode:()=>void; onElementLibrary:()=>void; onIndependentText:()=>void; onClose:()=>void; onAdvanced:()=>void;
}) {
  const {engine,state,notify}=useEditor();
  const sel=state.selection;
  const [variablesOpen,setVariablesOpen]=useState(false);
  const [labelDraft,setLabelDraft]=useState(sel?.elementLabel?.text??"");
  useEffect(()=>setLabelDraft(sel?.elementLabel?.text??""),[sel?.elementLabel?.text,sel?.layerId]);
  if(!sel) return null;
  const name=sel.isMulti?"چند المان":isBoundButton||sel.generatedButton?"دکمه":fieldKind?"ورودی":sel.isText?"متن":sel.isImage?"تصویر":sel.elementKind==="icon"?"آیکون":sel.isLine?"خط":sel.elementKind==="shape"?"شکل":sel.isGroup?"گروه":"المان";
  const layerId=!sel.locked&&!sel.isMulti?sel.layerId:undefined;
  return <section aria-label="تنظیمات المان انتخاب‌شده" className="min-w-0 space-y-2">
    <header className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold" style={{backgroundColor:tint,color:accent}}><SlidersHorizontal size={15}/> {labelMode?"متن روی "+name:"تنظیمات "+name}</span>
      <button type="button" onClick={onClose} className="flex h-8 items-center gap-1 rounded-full px-2 text-xs text-[#575368] hover:bg-[#F0EDF4]" aria-label="بازگشت به تنظیمات صفحه"><X size={15}/> بازگشت به صفحه</button>
    </header>
    {labelMode && sel.canLabel && layerId ? <section className="space-y-2 rounded-lg border border-[#C2BACD] p-2">
      <label className="flex items-center gap-2 text-xs font-medium">متن روی {name}<input aria-label={"متن روی "+name} maxLength={100} value={labelDraft} onChange={event=>setLabelDraft(event.target.value)} onBlur={()=>{if(labelDraft!==(sel.elementLabel?.text??""))engine.setSelectedElementLabel(layerId,{text:labelDraft})}} onKeyDown={event=>{if(event.key==="Enter")event.currentTarget.blur()}} placeholder="متن دلخواه" className="h-8 min-w-0 flex-1 rounded-md border border-[#8B8499] bg-[#F0EDF4] px-2 text-sm"/><Button size="sm" variant="secondary" onClick={()=>engine.setSelectedElementLabel(layerId,{text:labelDraft})}>اعمال</Button></label>
      {sel.elementLabel&&<div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs">رنگ متن<input type="color" aria-label="رنگ متن روی المان" value={/^#[0-9a-f]{6}$/i.test(sel.elementLabel.color)?sel.elementLabel.color:"#111827"} onChange={event=>engine.setSelectedElementLabel(layerId,{color:event.target.value})} className="h-8 w-12 rounded-md border border-[#C2BACD]"/></label><label className="flex items-center gap-2 text-xs">اندازهٔ متن<input type="number" aria-label="اندازهٔ متن روی المان" min={8} max={800} key={sel.elementLabel.fontSize} defaultValue={Math.round(sel.elementLabel.fontSize)} onBlur={event=>engine.setSelectedElementLabel(layerId,{fontSize:Number(event.currentTarget.value)})} className="h-8 w-20 rounded-md border border-[#8B8499] bg-[#F0EDF4] px-2"/></label><Button size="sm" variant="ghost" onClick={()=>engine.setSelectedElementLabel(layerId,{text:""})}>حذف متن</Button></div>}
      <p className="text-xs text-[#575368]">متن وسط همان المان قرار می‌گیرد و همراه آن حرکت می‌کند.</p>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={onElementMode}>تنظیمات {name}</Button><Button size="sm" variant="ghost" onClick={onIndependentText}><Plus size={14}/> متن مستقل</Button></div>
    </section>:<>
    {!isBoundButton && (sel.text||sel.generatedButton) && <SelectionInspector compact/>}
    {sel.elementKind&&<div className="flex flex-wrap gap-1.5">{sel.canLabel&&<Button size="sm" variant="secondary" onClick={onLabelMode}><Type size={15}/> {sel.elementLabel?.text?"ویرایش متن روی "+name:"افزودن متن روی "+name}</Button>}<Button size="sm" variant="ghost" onClick={onElementLibrary}><Plus size={14}/> {name} دیگر</Button></div>}
    {fieldEditor}
    <ContextToolbar compact onOpenBackground={onClose} onDelete={()=>removeFocusedElement(engine,notify)}/>
    <div className="rounded-lg border border-[#C2BACD] bg-[#F0EDF4] p-2">
      <PositionPanel compact/>
    </div>
    {layerId && <details className="rounded-lg border border-[#C2BACD] p-2">
      <summary className="cursor-pointer text-xs font-semibold text-ink-800">اتصال به متغیر و عملکرد</summary>
      <div className="mt-2">
        <PosterFieldBinding compact key={layerId+":"+sel.posterFieldId} layerId={layerId} pageId={state.pages[state.activePage]?.id} onClose={()=>{}} onManage={()=>setVariablesOpen(true)}/>
      </div>
    </details>}
    {variablesOpen && <div className="rounded-lg border border-[#C2BACD] p-2">
      <div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-1 text-xs font-semibold"><Braces size={15}/> متغیرها</span><Button size="sm" variant="ghost" onClick={()=>setVariablesOpen(false)}>بستن</Button></div>
      <VariablesPanel onOpenBulk={onAdvanced}/>
    </div>}
    </>}
    <p className="text-xs text-[#575368]">تغییرات روی همین بوم اعمال و ذخیره می‌شوند.</p>
  </section>;
}
