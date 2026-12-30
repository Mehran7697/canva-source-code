"use client";

import { isPosterButtonAction, isPosterUtilityAction, POSTER_BUTTON_ACTIONS } from "@/lib/design/navigation";
import { posterBindingIssue, useEditor } from "./editor-context";
import type { PosterField } from "@/lib/design/types";

function asHex(value: string | null, fallback: string): string {
  if (value && /^#[a-f0-9]{6}$/i.test(value)) return value;
  if (value && /^#[a-f0-9]{3}$/i.test(value)) return "#" + [...value.slice(1)].map((c) => c + c).join("");
  return fallback;
}

// A fixed-height inspector keeps the canvas viewport stable while choosing elements.
const INSPECTOR_ROW = "flex h-10 shrink-0 items-center gap-x-4 overflow-x-auto overflow-y-hidden border-b border-ink-100 bg-ink-50/50 px-3 [scrollbar-width:thin]";

export function SelectionInspector({compact=false}:{compact?:boolean}={}) {
  const { engine, state, notify } = useEditor();
  const box = state.selection;
  const row = compact ? "flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-[#C2BACD] p-2" : INSPECTOR_ROW;
  if (!box || box.isMulti || box.locked || !box.layerId) return <div className={row}><span className="truncate text-xs text-ink-500">{box ? (box.locked ? "المان قفل است" : "چند المان انتخاب شده") : "تنظیمات المان · بدون انتخاب"}</span></div>;
  const layerId = box.layerId;
  const field = state.posterFields.find((entry) => entry.id === box.posterFieldId && entry.kind === "button");
  const button = field?.button ?? (box.generatedButton ? {
    caption: box.generatedButton.caption, ink: asHex(box.generatedButton.ink, "#25123a"),
    color: asHex(box.fill, "#ffdc76"), target: "", validate: true,
  } : undefined);
  const inputStyle = "h-7 min-w-0 flex-1 rounded-md border border-ink-200 bg-white px-2 py-0.5 text-sm text-ink-900 focus:border-brand-500 focus:outline-none";
  const labelStyle = "flex shrink-0 items-center gap-2 whitespace-nowrap text-xs font-medium text-ink-700";

  function changeButton(patch: Partial<NonNullable<PosterField["button"]>>) {
    if (!button || !box) return;
    const appearance = { ...button, color: asHex(box.fill, button.color), ...patch };
    if (field) {
      engine.savePosterField({ ...field, button: appearance });
    } else if (patch.target) {
      const field: PosterField = { id: crypto.randomUUID(), label: appearance.caption, kind: "button", options: [],
        showOnPoster: true, required: false, button: appearance };
      const issue = posterBindingIssue(engine.bindPosterField(layerId, field, false, state.pages[state.activePage]?.id));
      if (issue) notify(issue, "error");
    } else {
      engine.setSelectedButtonAppearance(layerId, patch);
    }
  }

  return (
    <section aria-label="ویرایش کادر انتخاب‌شده" className={row}>
      {button ? <>
        <label className={labelStyle + " min-w-44 flex-1"}>متن دکمه
          <input key={layerId + ":" + button.caption} className={inputStyle} defaultValue={button.caption} maxLength={64} dir="auto"
            onBlur={(event) => {
              const caption = event.currentTarget.value.trim();
              if (!caption) event.currentTarget.value = button.caption;
              else if (caption !== button.caption) changeButton({ caption });
            }}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />
        </label>
        <label className={labelStyle}>پس‌زمینهٔ دکمه
          <input type="color" className="h-7 w-9 cursor-pointer" value={asHex(box.fill, button.color)}
            onChange={(event) => changeButton({ color: event.currentTarget.value })} />
        </label>
        <label className={labelStyle}>رنگ نوشته
          <input type="color" className="h-7 w-9 cursor-pointer" value={button.ink}
            onChange={(event) => changeButton({ ink: event.currentTarget.value })} />
        </label>
        <label className={labelStyle}>عملکرد دکمه
          <select className={inputStyle + " min-w-28"} value={button.target} onChange={(event) => {
            const target = event.currentTarget.value;
            changeButton({ target, validate: isPosterUtilityAction(target) ? target !== "invite" : (target !== "previous" && button.validate) });
          }}>
            {!button.target && <option value="">بدون عملکرد</option>}
            {POSTER_BUTTON_ACTIONS.map(([action, label]) => <option key={action} value={action}>{label}</option>)}
            {button.target && !isPosterButtonAction(button.target) && !state.pages.some((page) => page.id === button.target) &&
              <option value={button.target} disabled>صفحهٔ حذف‌شده</option>}
            {state.pages.map((page, i) => <option key={page.id} value={page.id}>{page.name || "صفحهٔ " + (i + 1).toLocaleString("fa-IR")}</option>)}
          </select>
        </label>
      </> : box.text ? <label className={labelStyle + " min-w-0 flex-1"}>متن کادر
        <textarea key={layerId + ":" + box.text.content} className={inputStyle + (compact?" h-auto! min-h-12 resize-y":" resize-none overflow-y-auto")}
          defaultValue={box.text.content} rows={compact?2:1} dir="auto" onFocus={()=>{if(compact)engine.finishTextEditing()}}
          onBlur={(event) => engine.setSelectedTextContent(layerId, event.currentTarget.value)}
          onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") event.currentTarget.blur(); }} />
      </label> : <strong className="text-xs font-medium text-ink-700">کادر انتخاب‌شده</strong>}
    </section>
  );
}
