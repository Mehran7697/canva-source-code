"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/i18n";
import { guidedChoiceFields, validGuidedRule } from "@/lib/design/guided-event";
import { useEditor } from "./editor-context";

export function GuidedRuleDialog({ onClose }: { onClose: () => void }) {
  const { engine, state, notify } = useEditor();
  const page = state.pages[state.activePage]?.data;
  const pages = state.pages.map(p=>p.data);
  const fields = guidedChoiceFields(page, state.posterFields);
  const initial = validGuidedRule(pages,state.posterFields,state.activePage,page?.flowRule);
  const [fieldId,setFieldId] = useState(initial?.fieldId ?? fields[0]?.id ?? "");
  const [routes,setRoutes] = useState<Record<string,string>>(Object.fromEntries(initial?.routes.map(r=>[r.value,r.targetPageId])??[]));
  const field = fields.find(f=>f.id===fieldId);
  const destinations = pages.map((p,i)=>({p,i})).filter(({i})=>i>state.activePage);
  const currentRole = page?.flowRole;
  const label = (name:string|undefined,index:number) => "صفحهٔ "+formatNumber(index+1)+(name?"، "+name:"");
  return <Dialog open onClose={onClose} title="شرط مسیر پویش" width="max-w-lg">
    <div dir="rtl" className="space-y-4 text-sm">
      <p className="rounded-xl bg-brand-50 p-3 text-brand-800">بدون شرط، کاربر به صفحه بعدی می‌رود. فقط برای گزینه‌هایی که مسیر متفاوت دارند مقصد انتخاب کن. دکمه قبلی به آخرین صفحه‌ای که دیده برمی‌گردد.</p>
      {!field || currentRole==="end" ? <div className="rounded-xl border border-ink-200 p-4 text-ink-600">
        برای ساخت مسیر شرطی، ابتدا روی همین صفحه یک قالب سؤال چندگزینه‌ای یا متغیر انتخاب تک‌گزینه‌ای قرار بده.
      </div> : <>
        <label className="block font-semibold">بر اساس پاسخ به سؤال
          <select className="mt-1 block w-full rounded-lg border border-ink-200 bg-white p-2" value={fieldId} onChange={event=>{setFieldId(event.target.value);setRoutes({})}}>
            {fields.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <div className="space-y-2 rounded-xl border border-ink-200 p-3">
          {field.options.map(value=><label key={value} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
            <span className="break-words text-ink-700">اگر «{value}» انتخاب شد</span>
            <select aria-label={"مسیر پاسخ "+value} className="min-w-0 w-full rounded-lg border border-ink-200 bg-white p-2" value={routes[value]??""}
              onChange={event=>setRoutes(old=>({...old,[value]:event.target.value}))}>
              <option value="">ادامه عادی (صفحه بعد)</option>
              {destinations.map(({p,i})=><option value={p.id} key={p.id}>{label(p.name,i)}</option>)}
            </select>
          </label>)}
        </div>
      </>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>بستن</Button>
        {field && currentRole!=="end" && <Button type="button" onClick={()=>{
          const chosen=field.options.filter(v=>routes[v]).map(v=>({value:v,targetPageId:routes[v]}));
          engine.setGuidedRule(page.id, chosen.length?{fieldId:field.id,routes:chosen}:undefined);
          notify(chosen.length?"شرط مسیر ذخیره شد.":"مسیر خطی تنظیم شد.");
          onClose();
        }}>اعمال مسیر</Button>}
      </div>
    </div>
  </Dialog>;
}
