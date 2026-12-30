"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type DragEvent } from "react";
import { DesignPreview } from "@/components/design-preview";
import { GripVertical, Plus } from "lucide-react";
import { formatNumber } from "@/lib/i18n";
import { campaignPageTitle } from "@/lib/design/focused-campaign";
import type { PosterField } from "@/lib/design/types";
import type { PageInfo } from "./engine";

/** Keep four content slots visible, packing to five when the campaign grows. */
export function campaignRowHeight(availableHeight:number,contentCount:number){
  const visible=contentCount>=5?5:4;
  // Padding, section gaps, fixed add-page button, dividers and row gaps.
  const reserved=94+4*(visible-1);
  return Math.max(48,Math.min(92,Math.floor((availableHeight-reserved)/(visible+2))));
}

export function CampaignPageSidebar({ pages, fields = [], open = true, activeIndex, width, height, busy, onSelect, onAppend, onMove }: {
  pages: readonly PageInfo[];
  fields?: readonly PosterField[];
  open?: boolean;
  activeIndex: number;
  width: number;
  height: number;
  busy: boolean;
  onSelect: (index: number) => void;
  onAppend: () => void;
  onMove: (from: number, to: number) => void;
}) {
  const navRef=useRef<HTMLElement>(null);
  const [rowHeight,setRowHeight]=useState(80);
  useLayoutEffect(()=>{
    const nav=navRef.current;if(!nav||!open)return;
    const fit=()=>{if(nav.clientHeight>0)setRowHeight(campaignRowHeight(nav.clientHeight,Math.max(0,pages.length-2)))};
    fit();if(typeof ResizeObserver==="undefined")return;
    const observer=new ResizeObserver(fit);observer.observe(nav);return()=>observer.disconnect();
  },[open,pages.length]);
  const middle = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  const dragging = useRef<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const slotRef = useRef<number | null>(null);
  const currentId = pages[activeIndex]?.id;
  useEffect(() => {
    const container = middle.current, button = selected.current;
    if (!container || !button || !container.contains(button)) return;
    const rect = container.getBoundingClientRect(), item = button.getBoundingClientRect();
    if (item.top < rect.top) container.scrollTop += item.top - rect.top - 4;
    else if (item.bottom > rect.bottom) container.scrollTop += item.bottom - rect.bottom + 4;
  }, [currentId, activeIndex, pages.length, open]);

  function clearDrag() {
    dragging.current = null;
    setDragId(null);
    updateSlot(null);
  }
  function updateSlot(slot: number | null) {
    if (slotRef.current === slot) return;
    slotRef.current = slot;
    setDropSlot(slot);
  }
  // An insertion slot is a boundary between content pages, not an existing page.
  function destinationForSlot(from: number, slot: number) {
    return slot + 1 - (from <= slot ? 1 : 0);
  }
  function slotAt(container: HTMLDivElement, y: number) {
    const rows = Array.from(container.querySelectorAll("[data-campaign-content-row]"));
    // Keep an expanded gap stable even while the neighboring rows animate.
    if (slotRef.current !== null) {
      const current = container.querySelector(`[data-campaign-drop-slot="${slotRef.current}"]`)?.getBoundingClientRect();
      if (current && y >= current.top && y <= current.bottom) return slotRef.current;
    }
    return rows.filter(row => {
      const rect = row.getBoundingClientRect();
      return y >= rect.top + rect.height / 2;
    }).length;
  }
  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (busy || !dragging.current) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const from = pages.findIndex(page=>page.id===dragging.current);
    const slot = slotAt(event.currentTarget,event.clientY);
    const target = destinationForSlot(from,slot);
    updateSlot(from > 0 && from < pages.length - 1 && target !== from ? slot : null);
  }
  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (busy || !dragging.current) return;
    event.preventDefault();
    const from = pages.findIndex(page=>page.id===dragging.current);
    const slot = slotAt(event.currentTarget,event.clientY);
    const target = destinationForSlot(from,slot);
    clearDrag();
    if (from > 0 && from < pages.length - 1 && target > 0 && target < pages.length - 1 && from !== target) onMove(from,target);
  }
  function gap(slot: number) {
    const hovered = dropSlot === slot;
    return <div key={"slot-"+slot} data-campaign-drop-slot={slot} data-active={hovered?"true":undefined} aria-hidden="true"
      className={`relative overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none ${hovered?"h-8":slot===0||slot===pages.length-2?"h-0":"h-1"}`}>
      <div className={`absolute inset-x-1 top-1 bottom-1 rounded-lg border border-dashed border-brand-600 bg-brand-100 transition-opacity duration-150 ${hovered?"opacity-100":"opacity-0"}`}/>
    </div>;
  }
  function card(page: PageInfo, index: number, title?: string) {
    const active = index === activeIndex;
    const content = index > 0 && index < pages.length - 1;
    const canDrag = content && pages.length > 3 && !busy;
    const number = formatNumber(index + 1);
    const heading = campaignPageTitle(page.data,fields);
    const caption = title && heading !== title ? title + " · " + heading : heading;
    return <button key={page.id} ref={active && content ? selected : undefined}
      type="button" disabled={busy} aria-current={active ? "page" : undefined} data-campaign-content-row={content ? page.id : undefined}
      aria-label={"رفتن به صفحهٔ " + number + "، " + (title || "محتوا")}
      title={caption + (canDrag ? " · برای جابه‌جایی بکشید" : "")}
      onClick={() => onSelect(index)}
      draggable={canDrag}
      onDragStart={event => {
        if (!canDrag) { event.preventDefault(); return; }
        dragging.current = page.id; setDragId(page.id);
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", page.id);
      }}
      onDragEnd={clearDrag}
      onKeyDown={event => {
        if (!canDrag || !event.altKey || !["ArrowUp","ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        const target = index + (event.key === "ArrowUp" ? -1 : 1);
        if (target > 0 && target < pages.length - 1) onMove(index,target);
      }}
      style={{height:rowHeight}} data-campaign-page-card
      className={`flex w-full min-w-0 select-none items-center gap-2 rounded-xl border px-2.5 text-start text-xs transition-colors focus-visible:outline-2 focus-visible:outline-brand-700 disabled:opacity-50 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${dragId === page.id ? "opacity-50" : ""} ${active ? "border-brand-600 bg-[#E5DAF7] text-brand-700 ring-1 ring-inset ring-brand-600" : "border-[#C2BACD] bg-[#F0EDF4] text-ink-700 hover:border-[#91879F]"}`}>
      <span className="shrink-0 min-w-5 text-center font-bold tabular-nums">{number}</span>
      <DesignPreview page={page.data} width={width} height={height} fit="contain" maxSize={240} fields={fields} retainPrevious alt="" className="pointer-events-none shrink-0 rounded-md bg-[#DAD4E3] campaign-thumbnail" style={{height:Math.max(36,rowHeight-10),width:Math.max(42,Math.min(80,Math.round((rowHeight-10)*.82)))}}/>
      <span className="min-w-0 flex-1 line-clamp-3 font-semibold leading-4">{caption}</span>
      {content && <GripVertical size={18} aria-hidden="true" className="pointer-events-none ms-auto shrink-0 text-[#81778F]"/>}
    </button>;
  }
  if (pages.length < 3) return null;
  return <nav ref={navRef} id="campaign-page-sidebar" aria-label="دسترسی سریع صفحات پویش" dir="rtl" className={`hidden my-3 ms-3 min-h-0 w-60 shrink-0 flex-col gap-2 rounded-2xl border border-[#C2BACD] bg-[#E3DFE8] px-2 py-2 shadow-sm 2xl:w-[280px] ${open?"lg:flex":""}`}>
    <div className="shrink-0 border-b border-[#C2BACD] pb-2" data-campaign-pinned="start">
      {card(pages[0],0,"شروع")}
    </div>
    <div ref={middle} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:#91879F_#E3DFE8]" aria-label="صفحات محتوای پویش"
      onDragOver={handleDragOver} onDrop={handleDrop}
      onDragLeave={event=>{const rect=event.currentTarget.getBoundingClientRect(); if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)updateSlot(null)}}>
      {pages.slice(1,-1).map((page,i)=><Fragment key={page.id}>{gap(i)}{card(page,i+1)}</Fragment>)}
      {gap(pages.length-2)}
    </div>
    <div className="shrink-0 space-y-2 border-t border-[#C2BACD] pt-2" data-campaign-pinned="end">
      <button type="button" disabled={busy} onClick={onAppend} aria-label="افزودن صفحه قبل از پایان" title="افزودن صفحه"
        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-600 bg-[#E5DAF7] text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-700 disabled:opacity-50">
        <Plus size={18}/> افزودن صفحه
      </button>
      {card(pages[pages.length-1],pages.length-1,"پایان")}
    </div>
  </nav>;
}
