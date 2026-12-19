"use client";

import { useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Copy, Maximize, Minus, Plus, Trash2 } from "lucide-react";
import { formatNumber } from "@/lib/i18n";
import { DesignPreview } from "@/components/design-preview";
import { IconButton } from "@/components/ui/button";
import { useEditor } from "./editor-context";

const ACTION_SIZE = "size-6! min-w-6! p-0!";
const STRIP_PADDING = 8;

export function PageStrip({ onFit, onManualZoom }: { onFit: () => void; onManualZoom: () => void }) {
  const { engine, state } = useEditor();
  const stripRef = useRef<HTMLOListElement>(null);
  const activePageRef = useRef<HTMLLIElement>(null);
  const zoomPct = Math.round(state.zoom * 100);

  useLayoutEffect(() => {
    const strip = stripRef.current;
    const activePage = activePageRef.current;
    if (!strip || !activePage) return;

    const stripBounds = strip.getBoundingClientRect();
    const pageBounds = activePage.getBoundingClientRect();
    const left = pageBounds.left - stripBounds.left - STRIP_PADDING;
    const right = pageBounds.right - stripBounds.right + STRIP_PADDING;
    const offset = right > 0 ? right : Math.min(left, 0);
    if (offset) strip.scrollBy({ left: offset });
  }, [state.activePage, state.pages.length]);

  const steps = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8];
  const stepZoom = (dir: 1 | -1) => {
    const z = state.zoom;
    const next = dir > 0 ? steps.find((s) => s > z + 0.001) : [...steps].reverse().find((s) => s < z - 0.001);
    onManualZoom();
    engine.setZoom(next ?? z);
  };
  return (
    <div className="flex h-24 shrink-0 items-center gap-3 border-t border-ink-200 bg-white px-3">
      <ol ref={stripRef} className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-2 py-2" aria-label="صفحه‌ها">
        {state.pages.map((p, i) => {
          const active = i === state.activePage;
          return (
            <li key={p.id} ref={active ? activePageRef : undefined} className={`group relative shrink-0 ${active ? "min-w-28" : ""}`}>
              <button
                type="button"
                onClick={() => engine.gotoPage(i)}
                aria-current={active ? "page" : undefined}
                aria-label={`صفحهٔ ${formatNumber(i + 1)}${p.name ? `، ${p.name}` : ""}`}
                className={`mx-auto block h-14 overflow-hidden rounded-md ring-2 ${active ? "ring-brand-600" : "ring-transparent hover:ring-ink-300"}`}
              >
                <DesignPreview page={p.data} width={state.width} height={state.height} alt="" className="h-14" />
              </button>
              <span className="absolute -top-1 start-1 rounded bg-white/90 px-1 text-[10px] font-medium text-ink-700 shadow-sm">{formatNumber(i + 1)}</span>
              {active && (
                <div className="pointer-events-none absolute inset-x-0 -top-2 z-10 hidden justify-center group-focus-within:flex group-hover:flex [@media(hover:none)]:flex">
                  <div role="group" aria-label="عملیات صفحهٔ انتخاب‌شده" className="pointer-events-auto flex gap-0.5 rounded-md bg-white p-0.5 shadow-panel">
                    <IconButton label="انتقال صفحه به راست" className={ACTION_SIZE} disabled={i === 0} onClick={() => engine.movePage(i, i - 1)}>
                      <ChevronRight size={13} />
                    </IconButton>
                    <IconButton label="انتقال صفحه به چپ" className={ACTION_SIZE} disabled={i === state.pages.length - 1} onClick={() => engine.movePage(i, i + 1)}>
                      <ChevronLeft size={13} />
                    </IconButton>
                    <IconButton label="کپی صفحه" className={ACTION_SIZE} onClick={() => engine.duplicatePage(i)}>
                      <Copy size={13} />
                    </IconButton>
                    <IconButton label="حذف صفحه" className={ACTION_SIZE} disabled={state.pages.length <= 1} onClick={() => engine.deletePage(i)}>
                      <Trash2 size={13} />
                    </IconButton>
                  </div>
                </div>
              )}
            </li>
          );
        })}
        <li className="shrink-0">
          <button
            type="button"
            onClick={() => engine.addPage()}
            className="flex h-14 w-14 items-center justify-center rounded-md border-2 border-dashed border-ink-300 text-ink-500 hover:border-brand-500 hover:text-brand-600"
            aria-label="افزودن صفحه"
            title="افزودن صفحه"
          >
            <Plus size={18} />
          </button>
        </li>
      </ol>
      <div dir="ltr" className="flex shrink-0 items-center gap-1">
        <IconButton label="کوچک‌نمایی (Ctrl+-)" onClick={() => stepZoom(-1)}>
          <Minus size={15} />
        </IconButton>
        <input
          type="range" dir="ltr"
          aria-label="بزرگ‌نمایی"
          min={5}
          max={400}
          value={Math.min(400, zoomPct)}
          onChange={(e) => {
            onManualZoom();
            engine.setZoom(Number(e.target.value) / 100);
          }}
          className="hidden w-28 accent-brand-600 md:block"
        />
        <IconButton label="بزرگ‌نمایی (Ctrl+=)" onClick={() => stepZoom(1)}>
          <Plus size={15} />
        </IconButton>
        <span className="w-12 text-center text-xs tabular-nums text-ink-700">{formatNumber(zoomPct)}٪</span>
        <IconButton label="متناسب با صفحه (Ctrl+0)" onClick={onFit}>
          <Maximize size={15} />
        </IconButton>
      </div>
    </div>
  );
}
