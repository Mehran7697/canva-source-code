"use client";

import { Type, ListChecks, MousePointerClick, Image, Shapes, Wallpaper } from "lucide-react";
import { useRef } from "react";

export const CAMPAIGN_SETTINGS = [
  { id: "text", label: "متن", Icon: Type, accent: "#6D4ACC", tint: "#EDE5FA" },
  { id: "question", label: "سؤال‌ها", Icon: ListChecks, accent: "#087D72", tint: "#DDF2ED" },
  { id: "button", label: "دکمه‌ها", Icon: MousePointerClick, accent: "#2563B5", tint: "#DFEBF9" },
  { id: "media", label: "رسانه", Icon: Image, accent: "#A63F77", tint: "#F5E2EE" },
  { id: "elements", label: "المان‌ها", Icon: Shapes, accent: "#99600E", tint: "#F7EAD4" },
  { id: "background", label: "پس‌زمینه", Icon: Wallpaper, accent: "#426C8C", tint: "#E0EAF1" },
] as const;
export type CampaignSettingsSection = typeof CAMPAIGN_SETTINGS[number]["id"];

export function CampaignSettingsTabs({section, onChange, appearance="panel", expanded=true}: {section:CampaignSettingsSection;onChange:(value:CampaignSettingsSection)=>void;appearance?:"panel"|"header";expanded?:boolean}) {
  const refs = useRef<Array<HTMLButtonElement|null>>([]);
  return <div dir="rtl" role="tablist" aria-label="ابزارهای ویرایش صفحه" className="flex min-w-0 shrink-0 gap-0.5 overflow-x-auto overscroll-x-contain px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {CAMPAIGN_SETTINGS.map(({id,label,Icon,accent,tint},index)=>{
      const active=section===id;
      return <button key={id} ref={el=>{refs.current[index]=el}} type="button" role="tab"
        id={"campaign-settings-tab-"+id} aria-controls="campaign-settings-panel" aria-selected={active} aria-expanded={appearance==="header"?active&&expanded:undefined} tabIndex={active?0:-1}
        onClick={()=>onChange(id)}
        onKeyDown={event=>{
          const count=CAMPAIGN_SETTINGS.length;
          const next=event.key==="ArrowLeft"?(index+1)%count:event.key==="ArrowRight"?(index+count-1)%count:event.key==="Home"?0:event.key==="End"?count-1:null;
          if(next===null)return;
          event.preventDefault();onChange(CAMPAIGN_SETTINGS[next].id);refs.current[next]?.focus();
        }}
        style={active&&(appearance==="panel"||expanded)?{color:accent,backgroundColor:tint}:undefined}
        className={`flex min-w-[70px] flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-current ${appearance==="header"?active&&expanded?"":"text-white hover:bg-white/15":active?"":"text-[#575368] hover:bg-[#F0EDF4]"}`}>
        <Icon size={17} strokeWidth={1.8} aria-hidden="true"/>{label}
      </button>;
    })}
  </div>;
}
