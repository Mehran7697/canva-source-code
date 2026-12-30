"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { Popover } from "@/components/ui/popover";

export const RibbonDetailsContext=createContext<{active:string|null;open:(key:string,title:string)=>void;updateTitle:(title:string)=>void;host:HTMLDivElement|null}|null>(null);

/** Small Word-style dialog launcher; the group stays compact until requested. */
function GroupLauncher({label,onClick,open,disabled=false}:{label:string;onClick:()=>void;open?:boolean;disabled?:boolean}){
  return <button type="button" aria-label={"تنظیمات تکمیلی "+label} title={"تنظیمات تکمیلی "+label} aria-controls="campaign-details-panel" aria-expanded={open} disabled={disabled} onClick={onClick}
    className={"flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#625B71] hover:bg-[#E3DAF8] hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-40 "+(open?"bg-[#E3DAF8] text-brand-700":"")}>
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11V3h8M6.5 6.5l6.5 6.5M8.5 13H13V8.5"/></svg>
  </button>;
}
export function RibbonGroup({label,children,className="",details,detailId,detailsWidth="w-[460px]!",onLaunch,launchDisabled=false}:{label:string;children:ReactNode;className?:string;details?:ReactNode;detailId?:string;detailsWidth?:string;onLaunch?:()=>void;launchDisabled?:boolean}){
  const panel=useContext(RibbonDetailsContext);
  const key=detailId??label;
  const active=panel?.active===key;
  useEffect(()=>{if(active)panel?.updateTitle(label)},[active,label]);
  const hasLauncher=details!=null||Boolean(onLaunch);
  return <section aria-label={label} className={"flex min-w-0 shrink-0 flex-col border-e border-[#D5CEDD] px-2 last:border-e-0 "+className}>
    <div className="flex min-h-[56px] flex-1 items-start gap-1">{children}</div>
    <div className="mt-0.5 flex h-5 items-center justify-center gap-0.5" dir="ltr">
      {hasLauncher&&<span className="w-5 shrink-0" aria-hidden="true"/>}
      <span dir="rtl" className="min-w-0 flex-1 truncate text-center text-[10px] leading-4 text-[#625B71]">{label}</span>
      {hasLauncher&&<GroupLauncher label={label} onClick={()=>panel&&details!=null?panel.open(key,label):onLaunch?.()} open={active} disabled={launchDisabled}/>}
      {active&&panel?.host&&details!=null&&createPortal(<div data-ribbon-details-content className="@container space-y-3">{details}</div>,panel.host)}
    </div>
  </section>;
}
export function RibbonCommand({label,Icon,onClick,disabled=false,open,dropdown=false}:{label:string;Icon:LucideIcon;onClick:()=>void;disabled?:boolean;open?:boolean;dropdown?:boolean}){
  return <button type="button" title={label} aria-label={label} aria-expanded={dropdown?Boolean(open):undefined} onClick={onClick} disabled={disabled}
    className={"flex h-[60px] min-w-[54px] max-w-[108px] shrink-0 flex-col items-center justify-start gap-0.5 rounded-md px-2 pt-1.5 text-center text-[11px] leading-4 text-[#393347] hover:bg-[#E9E3F3] focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-40 "+(open?"bg-[#E3DAF8] text-brand-700":"")}>
    <Icon size={22} strokeWidth={1.6} aria-hidden="true" className="text-brand-600"/>
    <span className="max-w-full whitespace-normal">{label}</span>
    {dropdown&&<ChevronDown size={10} aria-hidden="true" className="-mt-0.5"/>}
  </button>;
}
export function RibbonMenu({label,Icon,children,width="w-[320px]!",disabled=false}:{label:string;Icon:LucideIcon;children:ReactNode;width?:string;disabled?:boolean}){
  return <Popover label={label} className={width+" max-w-[calc(100vw-16px)]"} trigger={({toggle,open})=><RibbonCommand label={label} Icon={Icon} dropdown open={open} onClick={toggle} disabled={disabled}/>}>
    <div data-campaign-ribbon-menu className="@container space-y-2"><h3 className="border-b border-ink-100 pb-2 text-sm font-bold text-ink-900">{label}</h3>{children}</div>
  </Popover>;
}
