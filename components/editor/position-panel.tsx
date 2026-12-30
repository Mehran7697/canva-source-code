"use client";

import {
  AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignHorizontalSpaceAround,
  AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, AlignVerticalSpaceAround,
  ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Lock, Unlock,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { formatNumber } from "@/lib/i18n";
import { useEditor } from "./editor-context";
import type { SelectionGeometry, SelectionGeometryKey } from "./engine";
import { LayersPanel } from "./panels";

const TABS = [
  { id: "arrange", label: "چیدمان" },
  { id: "layers", label: "لایه‌ها" },
] as const;
type PositionTab = (typeof TABS)[number]["id"];

const ARRANGE = [
  ["forward", "یک لایه جلو", ArrowUp],
  ["backward", "یک لایه عقب", ArrowDown],
  ["front", "به جلوترین لایه", ArrowUpToLine],
  ["back", "به عقب‌ترین لایه", ArrowDownToLine],
] as const;
const ALIGN = [
  ["top", "بالا", AlignVerticalJustifyStart],
  ["left", "چپ", AlignHorizontalJustifyStart],
  ["middle", "میانه", AlignVerticalJustifyCenter],
  ["center", "مرکز", AlignHorizontalJustifyCenter],
  ["bottom", "پایین", AlignVerticalJustifyEnd],
  ["right", "راست", AlignHorizontalJustifyEnd],
] as const;
const actionStyle = "flex min-h-10 items-center gap-2 rounded-lg border border-ink-200 px-2 text-start text-xs text-ink-800 hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-default disabled:opacity-45 disabled:hover:border-ink-200 disabled:hover:bg-white";

const GEOMETRY_LABELS: Record<SelectionGeometryKey, string> = {
  width: "عرض", height: "ارتفاع", x: "موقعیت X", y: "موقعیت Y", angle: "چرخش",
};

function parsePositionNumber(input: string): number | null {
  const clean = input.trim()
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[−﹣]/g, "-")
    .replace(/[٫,]/g, ".");
  return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(clean) ? Number(clean) : null;
}

function PositionNumber({ field, value, disabled, onCommit, compact=false }: { compact?:boolean;
  field: SelectionGeometryKey; value: number; disabled: boolean; onCommit: (value: number) => boolean;
}) {
  const display = String(Math.round(value * 100) / 100);
  return (
    <label className="min-w-0 text-xs font-medium text-ink-800">
      <span className={`${compact?"mb-0.5":"mb-1.5"} block`}>{GEOMETRY_LABELS[field]}</span>
      <span dir="ltr" className={`flex ${compact?"h-8":"h-10"} items-center overflow-hidden rounded-lg border border-ink-200 bg-white px-2 focus-within:ring-1 focus-within:ring-brand-500`}>
        <input key={display} type="text" inputMode="decimal" disabled={disabled} defaultValue={display}
          className="min-w-0 flex-1 bg-transparent text-left text-sm tabular-nums text-ink-900 outline-none disabled:text-ink-500"
          onBlur={(event) => {
            const input = event.currentTarget;
            const next = parsePositionNumber(input.value);
            if (next === null || next === Number(display) || !onCommit(next)) input.value = display;
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              event.currentTarget.value = display;
              event.currentTarget.blur();
            } else if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        <span className="ms-1 shrink-0 text-[11px] font-normal text-ink-500" aria-hidden="true">{field === "angle" ? "°" : "px"}</span>
      </span>
    </label>
  );
}

function AdvancedPosition({ layerId, geometry, locked, compact=false }: { layerId: string; geometry: SelectionGeometry; locked: boolean; compact?:boolean }) {
  const { engine } = useEditor();
  const [ratioLocked, setRatioLocked] = useState(false);
  const allowRatio = !locked && geometry.width > 0 && geometry.height > 0;
  const field = (key: SelectionGeometryKey) => (
    <PositionNumber key={key} compact={compact} field={key} value={geometry[key]}
      disabled={locked || (key === "width" || key === "height") && geometry[key] <= 0}
      onCommit={value => engine.setSelectionGeometry(layerId, key, value, ratioLocked && allowRatio)} />
  );
  return (
    <div className={compact?"":"border-t border-ink-100 pt-4"}>
      <h3 className={`${compact?"mb-1.5":"mb-3"} text-sm font-semibold text-ink-900`}>{compact?"اندازه و موقعیت":"پیشرفته"}</h3>
      <div className={compact?"grid grid-cols-3 gap-1.5 @min-[590px]:grid-cols-6":"grid grid-cols-3 gap-x-2 gap-y-3"}>
        {field("width")}
        {field("height")}
        <div className="min-w-0">
          <span className={`${compact?"mb-0.5":"mb-1.5"} block text-xs font-medium text-ink-800`}>نسبت ابعاد</span>
          <button type="button" aria-label="قفل نسبت ابعاد" aria-pressed={ratioLocked}
            disabled={!allowRatio} onClick={() => setRatioLocked(!ratioLocked)}
            className={`grid ${compact?"h-8":"h-10"} w-full place-items-center rounded-lg border focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-45 ${ratioLocked ? "border-brand-300 bg-brand-50 text-brand-800" : "border-ink-200 text-ink-800 hover:bg-brand-50"}`}>
            {ratioLocked ? <Lock size={17} aria-hidden="true" /> : <Unlock size={17} aria-hidden="true" />}
          </button>
        </div>
        {field("x")}
        {field("y")}
        {field("angle")}
      </div>
    </div>
  );
}

export function PositionPanel({compact=false}:{compact?:boolean}={}) {
  const { engine, state } = useEditor();
  const sel = state.selection;
  const [tab, setTab] = useState<PositionTab>(() => sel ? "arrange" : "layers");
  const id = useId();
  const buttons = useRef<Partial<Record<PositionTab, HTMLButtonElement | null>>>({});
  const editableLayers=state.layers.filter(layer=>!layer.background);
  const selectedIndex = editableLayers.findIndex(layer => layer.selected);
  const atFront = !sel?.isMulti && selectedIndex === 0;
  const atBack = !sel?.isMulti && selectedIndex === editableLayers.length - 1;
  return (
    <div dir="rtl">
      <div role="tablist" aria-label="بخش‌های موقعیت" className={`${compact?"mb-2":"mb-4"} grid grid-cols-2 border-b border-ink-100`}
        onKeyDown={event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === "Home" ? "arrange" : event.key === "End" ? "layers" : tab === "arrange" ? "layers" : "arrange";
          setTab(next);
          buttons.current[next]?.focus();
        }}>
        {TABS.map(item => (
          <button key={item.id} id={`${id}-${item.id}`} type="button" role="tab"
            ref={button => { buttons.current[item.id] = button; }}
            aria-selected={tab === item.id} aria-controls={`${id}-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)}
            className={`${compact?"min-h-8":"min-h-10"} border-b-[3px] px-2 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 ${tab === item.id ? "border-brand-600 font-semibold text-brand-800" : "border-transparent text-ink-600 hover:bg-ink-50"}`}>
            {item.label}
          </button>
        ))}
      </div>
      <section id={`${id}-panel-layers`} role="tabpanel" aria-labelledby={`${id}-layers`} hidden={tab !== "layers"}>
        <LayersPanel />
      </section>
      <section id={`${id}-panel-arrange`} role="tabpanel" aria-labelledby={`${id}-arrange`} hidden={tab !== "arrange"}>
        {!sel ? (
          <p className="py-3 text-sm text-ink-500">برای تغییر چیدمان، یک عنصر از بوم یا تب «لایه‌ها» انتخاب کن.</p>
        ) : (
          <div className={compact?"space-y-2":"space-y-4"}>
            {compact && sel.layerId && sel.geometry && <AdvancedPosition compact key={sel.layerId} layerId={sel.layerId} geometry={sel.geometry} locked={sel.locked}/>}
            {selectedIndex>=0&&!sel.isMulti&&<p role="status" className="text-xs text-ink-500">لایهٔ {formatNumber(selectedIndex+1)} از {formatNumber(editableLayers.length)} (از رو)</p>}
            <div className={compact?"grid grid-cols-2 gap-1.5 @min-[550px]:grid-cols-4":"grid grid-cols-2 gap-2"} aria-label="ترتیب لایه‌ها" role="group">
              {ARRANGE.map(([direction, label, Icon]) => (
                <button key={direction} type="button" title={compact&&direction==="forward"?"جلوتر از نزدیک‌ترین المان هم‌پوشان؛ وگرنه یک لایه جلو":compact&&direction==="backward"?"عقب‌تر از نزدیک‌ترین المان هم‌پوشان؛ وگرنه یک لایه عقب":label} onClick={() => engine.reorder(direction)}
                  disabled={sel.locked || (direction === "forward" || direction === "front" ? atFront : atBack)}
                  className={actionStyle}>
                  <Icon size={16} className="shrink-0" aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-ink-900">{sel.isMulti ? "تراز عناصر" : "تراز با صفحه"}</h3>
              <div className={compact?"grid grid-cols-3 gap-1.5 @min-[550px]:grid-cols-6":"grid grid-cols-2 gap-2"}>
                {ALIGN.map(([mode, label, Icon]) => (
                  <button key={mode} type="button" onClick={() => engine.align(mode)} disabled={sel.locked} className={actionStyle}>
                    <Icon size={16} className="shrink-0" aria-hidden="true" /> {label}
                  </button>
                ))}
              </div>
            </div>
            {sel.isMulti && sel.count >= 3 && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => engine.distribute("x")} disabled={sel.locked} className={actionStyle}>
                  <AlignHorizontalSpaceAround size={16} className="shrink-0" aria-hidden="true" /> توزیع افقی
                </button>
                <button type="button" onClick={() => engine.distribute("y")} disabled={sel.locked} className={actionStyle}>
                  <AlignVerticalSpaceAround size={16} className="shrink-0" aria-hidden="true" /> توزیع عمودی
                </button>
              </div>
            )}
            {compact ? null : sel.layerId && sel.geometry ? (
              <AdvancedPosition key={sel.layerId} layerId={sel.layerId} geometry={sel.geometry} locked={sel.locked} />
            ) : (
              <div className="border-t border-ink-100 pt-4">
                <h3 className="mb-2 text-sm font-semibold text-ink-900">پیشرفته</h3>
                <p className="text-xs text-ink-500">برای تغییر دقیق اندازه، موقعیت یا چرخش، فقط یک عنصر انتخاب کن.</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
