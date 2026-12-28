"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ChevronLeft, Circle, Layers2, MoveLeft, Plus, Slash, X } from "lucide-react";
import { PAGE_TRANSITIONS } from "@/lib/design/page-transitions";
import type { PageTransitionKind } from "@/lib/design/types";

export function TransitionGap({ label, open, applied, onOpen, onAdd }: {
  label: string; open: boolean; applied: boolean; onOpen: (button: HTMLButtonElement) => void; onAdd?: () => void;
}) {
  const visual = "flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-700 shadow-sm hover:border-brand-500 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-700";
  return (
    <li className="group/gap relative z-20 h-full min-h-14 w-7 shrink-0 self-stretch sm:w-4">
      <div className="pointer-events-none absolute inset-y-0 left-1/2 flex -translate-x-1/2 flex-col items-center justify-center gap-1">
        {onAdd && <button type="button" onClick={onAdd} aria-label="افزودن صفحه در این فاصله" title="افزودن صفحه"
          className={visual + " pointer-events-none opacity-0 group-hover/gap:pointer-events-auto group-hover/gap:opacity-100 group-focus-within/gap:pointer-events-auto group-focus-within/gap:opacity-100 max-sm:hidden"}>
          <Plus size={16} aria-hidden="true" />
        </button>}
        <button type="button" aria-label={label} title="افکت گذار" aria-expanded={open}
          onClick={event => onOpen(event.currentTarget)}
          className={visual + (open || applied
            ? " pointer-events-auto ring-1 ring-brand-400"
            : " pointer-events-auto sm:pointer-events-none sm:opacity-0 group-hover/gap:pointer-events-auto group-hover/gap:opacity-100 group-focus-within/gap:pointer-events-auto group-focus-within/gap:opacity-100 [@media(pointer:coarse)]:pointer-events-auto [@media(pointer:coarse)]:opacity-100")}>
          <MoveLeft size={14} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

function Sample({ kind, playing, replay }: { kind: PageTransitionKind; playing: boolean; replay: number }) {
  const stripes = kind === "dissolve" || kind === "color";
  return <span aria-hidden="true" className="poster-transition-sample relative block h-11 w-[68px] rounded-md bg-brand-100 sm:h-12 sm:w-[72px]"
    data-page-effect={kind} data-playing={playing && kind !== "none" ? "" : undefined}>
    {kind === "none" ? <Slash size={27} className="absolute inset-0 m-auto text-brand-600" /> : <>
      <span className="absolute inset-y-2 left-1.5 w-10 rounded bg-brand-300" />
      <span key={replay} className="poster-transition-card absolute inset-y-2 right-1.5 flex w-10 items-center justify-center overflow-hidden rounded bg-brand-600 text-white">
        {stripes && <span className="flex h-full w-full flex-row-reverse"><i className="w-1/3 bg-white/65" /><i className="w-1/3 bg-white/35" /><i className="w-1/3 bg-white/10" /></span>}
        {kind === "circle" && <Circle size={19} className="fill-white/35 text-white/55" />}
        {(kind === "slide" || kind === "line") && <ArrowLeft size={17} />}
        {kind === "flow" && <ChevronLeft size={20} />}
        {kind === "stack" && <Layers2 size={17} />}
        {kind === "chop" && <ArrowDown size={16} className="rotate-45" />}
      </span>
    </>}
  </span>;
}

export function PageTransitionPicker({ edgeLabel, selected, onSelect, onClose }: {
  edgeLabel: string; selected: PageTransitionKind; onSelect: (kind: PageTransitionKind) => void; onClose: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const [playing, setPlaying] = useState<PageTransitionKind | null>(null);
  const [replay, setReplay] = useState(0);
  useLayoutEffect(() => { title.current?.focus({ preventScroll: true }); }, [edgeLabel]);
  function play(kind: PageTransitionKind) { setPlaying(kind); setReplay(value => value + 1); }
  return <section aria-label="ترنزیشن صفحات" dir="rtl"
    className="absolute inset-x-2 bottom-full z-40 mb-2 max-h-[min(60dvh,520px)] overflow-y-auto rounded-2xl border border-brand-200 bg-white px-3 pb-3 text-ink-900 shadow-pop sm:inset-x-auto sm:end-3 sm:w-[350px]"
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
    }}>
    <header className="sticky top-0 z-10 flex items-start justify-between gap-2 bg-white py-3">
      <div>
        <h2 tabIndex={-1} ref={title} className="text-sm font-bold outline-none">ترنزیشن صفحات</h2>
        <p className="mt-1 text-xs text-ink-600">{edgeLabel}</p>
      </div>
      <button type="button" aria-label="بستن ترنزیشن" onClick={onClose}
        className="rounded-md p-1.5 text-ink-600 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-700"><X size={17} /></button>
    </header>
    <div className="grid grid-cols-3 gap-2">
      {PAGE_TRANSITIONS.map(({kind, label}) => <button key={kind} type="button" aria-pressed={kind === selected}
        onPointerEnter={event => { if (event.pointerType === "mouse") play(kind); }}
        onPointerLeave={() => setPlaying(null)}
        onClick={() => { onSelect(kind); play(kind); }}
        className={`flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl border p-1 text-center text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-brand-700 ${kind === selected ? "border-brand-600 bg-brand-50 font-bold text-brand-800 ring-1 ring-brand-600" : "border-ink-200 text-ink-800 hover:border-brand-400"}`}>
        <Sample kind={kind} playing={playing === kind} replay={playing === kind ? replay : 0} />
        {label}
      </button>)}
    </div>
  </section>;
}
