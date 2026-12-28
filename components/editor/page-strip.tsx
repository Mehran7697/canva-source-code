"use client";

import { Fragment, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, Download, LayoutGrid, MoreHorizontal, PanelBottom, Pencil, Plus, Trash2 } from "lucide-react";
import { formatNumber } from "@/lib/i18n";
import { DesignPreview } from "@/components/design-preview";
import { IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Popover } from "@/components/ui/popover";
import { posterPageDownload } from "@/lib/design/poster-fields";
import { transitionForPages } from "@/lib/design/page-transitions";
import { canRemoveGuidedPage, isGuidedEvent, GUIDED_STAGE_LABELS, guidedChoiceFields } from "@/lib/design/guided-event";
import { useEditor } from "./editor-context";
import { PageTransitionPicker, TransitionGap } from "./page-transition-picker";
import { GuidedRuleDialog } from "./guided-rule-dialog";

const STRIP_PADDING = 8;
const ZOOM_PRESETS = [300, 200, 125, 100, 75, 50, 25, 10] as const;
const THUMBNAIL_TILE = "h-14 w-[94px] sm:h-16 sm:w-[114px]";

function PageActionsContent({
  label, name, width, height, index, total, rename, duplicate, add, move, remove, download, guided = false,
}: {
  label: string; name?: string; width: number; height: number; index: number; total: number; guided?: boolean;
  rename: (name: string) => void; duplicate: () => void; add: () => void;
  move: (offset: -1 | 1) => void; remove: () => void; download: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const renameInput = useRef<HTMLInputElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(name ?? "");

  useLayoutEffect(() => {
    if (renaming) { renameInput.current?.focus(); renameInput.current?.select(); }
    else panel.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [renaming]);
  const action = (caption: string, icon: ReactNode, run: () => void, danger = false) => (
    <button type="button" onClick={run}
      className={`flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-start text-sm focus-visible:outline-2 focus-visible:outline-brand-600 ${danger ? "text-danger-600 hover:bg-red-50" : "text-ink-800 hover:bg-brand-50"}`}>
      <span className="shrink-0" aria-hidden="true">{icon}</span>{caption}
    </button>
  );

  return (
    <div ref={panel} onKeyDown={(event) => {
      event.stopPropagation();
      if (renaming || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const controls = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
      if (!controls.length) return;
      const current = controls.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? controls.length - 1
        : (current + (event.key === "ArrowDown" ? 1 : -1) + controls.length) % controls.length;
      event.preventDefault();
      controls[next]?.focus();
    }}>
      <div className="border-b border-ink-100 px-2.5 pb-2 pt-1.5">
        {renaming ? (
          <form onSubmit={event => { event.preventDefault(); rename(draft.trim()); }}>
            <label className="block text-xs font-semibold text-ink-700">نام صفحه
              <input ref={renameInput} type="text" maxLength={120} dir="auto" value={draft} onChange={event => setDraft(event.target.value)}
                className="mt-1 h-8 w-full rounded-md border border-ink-200 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-brand-600" />
            </label>
            <div className="mt-2 flex gap-1">
              <button type="submit" className="rounded-md bg-brand-600 px-2 py-1 text-xs text-white">ذخیره</button>
              <button type="button" onClick={() => setRenaming(false)} className="rounded-md px-2 py-1 text-xs text-ink-700 hover:bg-ink-100">انصراف</button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => { setDraft(name ?? ""); setRenaming(true); }} aria-label="تغییر نام صفحه"
            className="flex w-full items-center justify-between gap-2 rounded-md p-0.5 text-start text-sm font-bold text-ink-900 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600">
            <span className="truncate">{label}</span><Pencil size={14} className="shrink-0" aria-hidden="true" />
          </button>
        )}
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
          <PanelBottom size={14} className="text-brand-600" aria-hidden="true" />
          اندازهٔ صفحه <bdi>{formatNumber(width)} × {formatNumber(height)}</bdi> پیکسل
        </p>
      </div>
      {!renaming && <>
        <div className="py-1">
          {!guided && action("کپی صفحه", <Copy size={17} />, duplicate)}
          {action(guided ? "افزودن صفحه محتوا" : "افزودن صفحه جدید در اینجا", <Plus size={18} />, add)}
          {(guided ? index > 1 && index < total - 1 : index > 0) && action("انتقال صفحه به راست", <ChevronRight size={17} />, () => move(-1))}
          {(guided ? index > 0 && index < total - 2 : index + 1 < total) && action("انتقال صفحه به چپ", <ChevronLeft size={17} />, () => move(1))}
        </div>
        <div className="border-t border-ink-100 py-1">
          {action("دانلود این صفحه", <Download size={17} />, download)}
          {(guided ? total > 3 && index > 0 && index < total - 1 : total > 1) && action("حذف صفحه", <Trash2 size={17} />, remove, true)}
        </div>
      </>}
    </div>
  );
}

function ThumbnailPageMenu({ pageId, index, name, active }: { pageId: string; index: number; name?: string; active: boolean }) {
  const { engine, state, notify } = useEditor();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const label = name ? `صفحهٔ ${formatNumber(index + 1)}، ${name}` : `صفحهٔ ${formatNumber(index + 1)}`;
  return (
    <div className="absolute end-1.5 top-1.5 z-10">
      <Popover label={`عملیات ${label}`} align="center" className="w-60 p-1!"
        trigger={({ open, toggle }) => (
          <button ref={triggerRef} type="button" aria-label={`گزینه‌های ${label}`} aria-expanded={open} aria-haspopup="dialog"
            onClick={toggle}
            className={`flex h-6 w-8 items-center justify-center rounded-full text-white shadow-sm transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${open ? "bg-brand-700" : "bg-ink-700/85 hover:bg-brand-700"} ${active || open ? "opacity-100" : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"}`}>
            <MoreHorizontal size={17} aria-hidden="true" />
          </button>
        )}>
        {(close) => {
          const run = (fn: (i: number) => void | Promise<void>) => {
            triggerRef.current?.focus({ preventScroll: true });
            close();
            void (async () => {
              try {
                const position = engine.getState().pages.findIndex(p => p.id === pageId);
                if (position !== -1) await fn(position);
              } catch (error) {
                notify(error instanceof Error ? error.message : "عملیات صفحه انجام نشد.", "error");
              }
            })();
          };
          return <PageActionsContent label={label} name={name} index={index} total={state.pages.length} guided={isGuidedEvent(state.pages.map(p => p.data))}
            width={state.width} height={state.height}
            rename={newName => run(i => engine.renamePage(i, newName))}
            duplicate={() => run(i => engine.duplicatePage(i))}
            add={() => run(i => engine.addPage(i))}
            move={offset => run(i => engine.movePage(i, i + offset))}
            remove={() => run(i => engine.deletePage(i))}
            download={() => run(async i => {
              const snapshot = engine.toDoc();
              const art = posterPageDownload(snapshot, i);
              const { exportDesign } = await import("./export");
              await exportDesign(art, snapshot.pages[i]?.name || `poster-page-${i + 1}`, { format: "png", scale: 1, pages: [0], transparent: false, quality: 1 });
            })} />;
        }}
      </Popover>
    </div>
  );
}

export function PageStrip({ onFit, onFill, onManualZoom, zoomMode, onPreview }: {
  onFit: () => void; onFill: () => void; onManualZoom: () => void; zoomMode: "fit" | "fill" | null; onPreview?: () => void;
}) {
  const { engine, state, notify } = useEditor();
  const pageData = state.pages.map(page => page.data);
  const guided = isGuidedEvent(pageData);
  const guidedStage = guided ? state.pages[state.activePage]?.data.flowRole : undefined;
  const currentStage = guidedStage === "end" ? 2 : guidedStage === "content" ? 1 : 0;
  const [guidedFullView, setGuidedFullView] = useState(false);
  const thumbnailsId = useId();
  const zoomTriggerRef = useRef<HTMLButtonElement>(null);
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [showOverview, setShowOverview] = useState(false);
  const [showRule, setShowRule] = useState(false);
  const [overviewBusy, setOverviewBusy] = useState(false);
  const pendingOverviewAction = useRef(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const activePageRef = useRef<HTMLLIElement>(null);
  const deletingThumbnail = useRef<HTMLButtonElement | null>(null);
  const selectedPageId = state.pages[state.activePage]?.id;
  const previousSelection = useRef(selectedPageId);
  const stripAnchor = useRef<"end" | "active">(guided ? "active" : "end");
  const appendRequested = useRef(false);
  const [edge, setEdge] = useState<{ from: string; to: string } | null>(null);
  const edgeTrigger = useRef<HTMLButtonElement>(null);
  const toIndex = edge ? state.pages.findIndex(page => page.id === edge.to) : -1;
  const edgeIsOpen = showThumbnails && toIndex > 0 && state.pages[toIndex - 1].id === edge?.from && (!guided || guidedFullView || pageData[toIndex].flowRole === guidedStage && pageData[toIndex-1].flowRole === guidedStage);
  function closeTransitions() {
    setEdge(null);
    edgeTrigger.current?.focus({ preventScroll: true });
  }
  const zoomPct = Math.round(state.zoom * 100);

  useLayoutEffect(() => {
    const strip = stripRef.current;
    const activePage = activePageRef.current;
    const selectionChanged = previousSelection.current !== selectedPageId;
    previousSelection.current = selectedPageId;
    if (!showThumbnails || !strip) return;
    if (selectionChanged) {
      stripAnchor.current = appendRequested.current ? "end" : "active";
      appendRequested.current = false;
    }

    function positionStrip() {
      if (!strip || strip.scrollWidth <= strip.clientWidth) return;
      if (stripAnchor.current === "end") {
        // This is the left edge of an explicitly RTL scroller.
        strip.scrollLeft = strip.clientWidth - strip.scrollWidth;
        return;
      }
      if (!activePage) return;
      const stripBounds = strip.getBoundingClientRect();
      const pageBounds = activePage.getBoundingClientRect();
      const left = pageBounds.left - stripBounds.left - STRIP_PADDING;
      const right = pageBounds.right - stripBounds.right + STRIP_PADDING;
      const offset = right > 0 ? right : Math.min(left, 0);
      if (offset) strip.scrollBy({ left: offset });
    }
    positionStrip();
    if (deletingThumbnail.current && !deletingThumbnail.current.isConnected) {
      deletingThumbnail.current = null;
      if (document.activeElement === document.body) {
        activePage?.querySelector<HTMLButtonElement>('button[data-page-thumbnail]')?.focus({ preventScroll: true });
      }
    }
    const observer = new ResizeObserver(positionStrip);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [selectedPageId, showThumbnails, state.activePage, state.pages.length, guidedFullView]);

  async function deleteFromThumbnail(event: KeyboardEvent<HTMLButtonElement>, pageId: string) {
    if (event.key !== "Delete" || event.defaultPrevented || event.nativeEvent.isComposing) return;
    // Do not let the canvas shortcut delete an element while a page card has focus.
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (event.repeat || engine.pageCount < 2 || deletingThumbnail.current) return;
    const index = engine.getState().pages.findIndex(page => page.id === pageId);
    if (index < 0 || !canRemoveGuidedPage(engine.getState().pages.map(page => page.data), index)) return;
    deletingThumbnail.current = event.currentTarget;
    try {
      await engine.deletePage(index);
    } catch (error) {
      notify(error instanceof Error ? error.message : "صفحه حذف نشد.", "error");
    } finally {
      // The next render can restore focus to the remaining active card.
      if (engine.getState().pages.some(page => page.id === pageId)) deletingThumbnail.current = null;
    }
  }

  async function editFromOverview(action: () => Promise<void>) {
    if (pendingOverviewAction.current) return;
    pendingOverviewAction.current = true;
    setOverviewBusy(true);
    try {
      await action();
      setShowOverview(false);
    } catch (error) {
      notify(error instanceof Error ? error.message : "صفحه باز نشد.", "error");
    } finally {
      pendingOverviewAction.current = false;
      setOverviewBusy(false);
    }
  }

  return (
    <footer
      className="relative shrink-0 border-t border-brand-200 bg-linear-to-l from-brand-100 via-brand-50 to-brand-100 px-2 sm:px-3"
      onKeyDown={(event) => {
        if (event.key === " " && event.target instanceof HTMLButtonElement) event.stopPropagation();
      }}
    >
      {guided && guidedStage && <div dir="rtl" className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200/75 px-1 py-2 sm:px-2" aria-label="مراحل ساخت پویش">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded-md bg-brand-600 px-2 py-1 text-[11px] font-semibold text-white">مرحله {formatNumber(currentStage+1)} از ۳</span>
          <strong className="text-sm text-brand-900">{GUIDED_STAGE_LABELS[guidedStage]}</strong>
          <span className="hidden text-xs text-ink-500 lg:inline">{guidedStage === "start" ? "صفحهٔ ورود پویش را طراحی کن" : guidedStage === "content" ? "صفحه‌های میانی را اضافه و طراحی کن" : "خروجی نهایی را طراحی و امتحان کن"}</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-pressed={guidedFullView} onClick={() => {setEdge(null);setGuidedFullView(v=>!v);}} className="rounded-lg px-2 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-200/60">{guidedFullView ? "نمای مرحله‌ای" : "نمای کامل"}</button>
          {currentStage>0 && <button type="button" onClick={()=>{setEdge(null);void engine.gotoPage(currentStage===2?state.pages.length-2:0)}} className="rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700">مرحله قبل</button>}
          <button type="button" onClick={()=>{setEdge(null);if(currentStage===2){onPreview?.();return;}void engine.gotoPage(currentStage===0?1:state.pages.length-1)}} className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">{currentStage===0?"مرحله بعد: محتوا":currentStage===1?"مرحله بعد: پایان":"تست پویش"}</button>
        </div>
      </div>}
      <div id={thumbnailsId} dir="rtl" hidden={!showThumbnails} className="min-w-0">
      {showThumbnails && <div className="flex min-w-0 items-start justify-center">
      <div ref={stripRef} className="min-w-0 overflow-x-auto overscroll-x-contain">
      <ol className="flex w-max items-center px-1 pb-3 pt-3" aria-label="بندانگشتی صفحه‌ها">
        {state.pages.map((p, i) => {
          if(guided && !guidedFullView && p.data.flowRole!==guidedStage) return null;
          const active = i === state.activePage;
          const prior = state.pages[i - 1];
          const fromPage = guided && !guidedFullView && prior?.data.flowRole!==guidedStage ? undefined : prior;
          const effect = fromPage ? transitionForPages([fromPage.data, p.data], 0, 1) : undefined;
          return (
            <Fragment key={p.id}>
            {fromPage && <TransitionGap
              label={`ترنزیشن بین صفحهٔ ${formatNumber(i)} و ${formatNumber(i + 1)}`}
              open={edgeIsOpen && edge?.to === p.id}
              applied={effect !== undefined && effect !== "none"}
              onOpen={button => {
                if (edgeIsOpen && edge?.to === p.id) { closeTransitions(); return; }
                edgeTrigger.current = button;
                setEdge({ from: fromPage.id, to: p.id });
              }}
              onAdd={() => {
                setEdge(null);
                void engine.addPage(i - 1).catch(error => notify(error instanceof Error ? error.message : "صفحه اضافه نشد.", "error"));
              }} />}
            {guided && guidedFullView && p.data.flowRole === "end" && <li className="shrink-0 ms-1 me-2">
              <button type="button" aria-label="افزودن صفحه محتوا" title="افزودن صفحه محتوا" onClick={() => {
                if (appendRequested.current) return;
                appendRequested.current = true; setEdge(null);
                void engine.addPage(engine.pageCount - 2).catch(error => { appendRequested.current = false; notify(error instanceof Error ? error.message : "افزودن صفحه ناموفق بود.", "error"); });
              }} className={`flex items-center justify-center rounded-xl border-2 border-dashed border-brand-400 bg-white/65 text-brand-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-700 ${THUMBNAIL_TILE}`}><Plus size={20} /></button>
              <span className="mt-1 block text-center text-[11px] font-semibold text-brand-700">افزودن محتوا</span>
            </li>}
            <li ref={active ? activePageRef : undefined} className="group relative shrink-0">
              <button
                type="button"
                data-page-thumbnail
                aria-keyshortcuts={canRemoveGuidedPage(pageData, i) ? "Delete" : undefined}
                onClick={event => {
                  event.currentTarget.focus({ preventScroll: true });
                  void engine.gotoPage(i);
                }}
                onKeyDown={event => void deleteFromThumbnail(event, p.id)}
                aria-current={active ? "page" : undefined}
                aria-label={`صفحهٔ ${formatNumber(i + 1)}${p.name ? `، ${p.name}` : ""}`}
                className={`relative block rounded-xl border-2 bg-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${THUMBNAIL_TILE} ${active ? "border-brand-600 shadow-brand-200" : "border-brand-200 hover:border-brand-500"}`}
              >
                <DesignPreview page={p.data} width={state.width} height={state.height} fit="contain" maxSize={240} alt="" className="h-full w-full rounded-[9px] bg-brand-50/60" />
                <span aria-hidden="true" className={`pointer-events-none absolute bottom-1 start-1.5 flex min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold leading-5 shadow-sm ${active ? "bg-brand-700 text-white" : "bg-white text-brand-700 ring-1 ring-brand-200"}`}>{formatNumber(i + 1)}</span>
              </button>
              <ThumbnailPageMenu pageId={p.id} index={i} name={p.name} active={active} />
              {guided && p.data.flowRole && <span className={`mt-1 block rounded-md px-1.5 py-0.5 text-center text-[11px] font-semibold ${p.data.flowRole === "start" ? "bg-emerald-100 text-emerald-800" : p.data.flowRole === "end" ? "bg-amber-100 text-amber-800" : "bg-brand-100 text-brand-800"}`}>{GUIDED_STAGE_LABELS[p.data.flowRole]}{p.data.flowRole === "content" ? ` ${formatNumber(i)}` : ""}</span>}
            </li>
            </Fragment>
          );
        })}
        {guided && !guidedFullView && guidedStage === "content" && <li className="shrink-0 ms-1 me-2">
              <button type="button" aria-label="افزودن صفحه محتوا" title="افزودن صفحه محتوا" onClick={() => {
                if (appendRequested.current) return;
                appendRequested.current = true; setEdge(null);
                void engine.addPage(engine.pageCount - 2).catch(error => { appendRequested.current = false; notify(error instanceof Error ? error.message : "افزودن صفحه ناموفق بود.", "error"); });
              }} className={`flex items-center justify-center rounded-xl border-2 border-dashed border-brand-400 bg-white/65 text-brand-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-700 ${THUMBNAIL_TILE}`}><Plus size={20} /></button>
              <span className="mt-1 block text-center text-[11px] font-semibold text-brand-700">افزودن محتوا</span>
            </li>}
      </ol>
      </div>
      {!guided && <div className="ms-1 shrink-0 pb-3 pt-3 sm:ms-3">
          <button
            type="button"
            onClick={() => {
              if (appendRequested.current) return;
              appendRequested.current = true;
              setEdge(null);
              void engine.addPage(engine.pageCount - 1).catch(error => {
                appendRequested.current = false;
                notify(error instanceof Error ? error.message : "صفحه اضافه نشد.", "error");
              });
            }}
            className={`flex items-center justify-center rounded-xl border-2 border-dashed border-brand-400 bg-white/65 text-brand-700 hover:border-brand-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-700 ${THUMBNAIL_TILE}`}
            aria-label="افزودن صفحه"
            title="افزودن صفحه"
          >
            <Plus size={18} />
          </button>
      </div>}
      </div>}
      </div>
      <div dir="ltr" className="flex min-h-11 items-center justify-end gap-1 border-brand-200/65 py-1 sm:gap-2">
      {guided && guidedStage !== "end" && guidedChoiceFields(state.pages[state.activePage]?.data, state.posterFields).length > 0 && <button type="button" dir="rtl" onClick={() => setShowRule(true)} className="me-auto shrink-0 rounded-lg bg-white/80 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100" title="تنظیم اختیاری مسیر بر اساس پاسخ">شرط مسیر{state.pages[state.activePage]?.data.flowRule?.routes.length ? " · "+formatNumber(state.pages[state.activePage].data.flowRule!.routes.length) : ""}</button>}
      <div className="flex shrink-0 items-center rounded-xl bg-white/85 px-0.5 py-0.5 ring-1 ring-brand-200 sm:gap-1 sm:px-1">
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
        <Popover
          label="گزینه‌های بزرگ‌نمایی"
          className="min-w-[144px] rounded-2xl! p-1!"
          trigger={({ open, toggle }) => (
            <button type="button" ref={zoomTriggerRef} aria-haspopup="dialog" aria-expanded={open}
              aria-label={`بزرگ‌نمایی: ${formatNumber(zoomPct)}٪`}
              onClick={toggle}
              className={`h-8 min-w-12 rounded-lg px-2 text-center text-xs font-semibold tabular-nums text-brand-700 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-700 ${open ? "bg-brand-100" : ""}`}>
              {formatNumber(zoomPct)}٪
            </button>
          )}
        >
          {close => {
            const option = (label: string, selected: boolean, action: () => void) => (
              <button key={label} type="button" aria-pressed={selected}
                onClick={() => { action(); close(); zoomTriggerRef.current?.focus({ preventScroll: true }); }}
                className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-brand-700 ${selected ? "bg-brand-100 font-semibold text-brand-800" : "text-ink-800 hover:bg-ink-50"}`}>
                <bdi>{label}</bdi>
                {selected && <Check size={16} aria-hidden="true" />}
              </button>
            );
            return (
              <>
                {ZOOM_PRESETS.map(value => option(`${formatNumber(value)}٪`, zoomMode === null && zoomPct === value, () => {
                  onManualZoom();
                  engine.setZoom(value / 100);
                }))}
                <div className="my-1 border-t border-ink-100" />
                {option("نمایش کامل", zoomMode === "fit", onFit)}
                {option("پر کردن قاب", zoomMode === "fill", onFill)}
              </>
            );
          }}
        </Popover>
      </div>
      <button
        type="button"
        dir="rtl"
        aria-controls={thumbnailsId}
        aria-expanded={showThumbnails}
        onClick={() => { setEdge(null); stripAnchor.current = "end"; setShowThumbnails((value) => !value); }}
        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-700 sm:px-2.5 ${showThumbnails ? "bg-brand-200 text-ink-900" : "text-brand-700 hover:bg-brand-200/60"}`}
      >
        <PanelBottom size={16} aria-hidden="true" />
        صفحات
      </button>
      <span className="whitespace-nowrap px-0.5 text-xs font-semibold tabular-nums text-brand-700 sm:px-1.5">
        <span className="sr-only">صفحهٔ </span>{formatNumber(state.pages.length ? state.activePage + 1 : 0)}
        <span aria-hidden="true"> / </span><span className="sr-only"> از </span>{formatNumber(state.pages.length)}
      </span>
      <IconButton
        label="نمای شبکه‌ای صفحات"
        aria-haspopup="dialog"
        aria-expanded={showOverview}
        active={showOverview}
        className="shrink-0 focus-visible:outline-2 focus-visible:outline-brand-700"
        onClick={() => setShowOverview(true)}
      >
        <LayoutGrid size={17} aria-hidden="true" />
      </IconButton>
      </div>

      {guided && showRule && <GuidedRuleDialog key={state.pages[state.activePage]?.id} onClose={() => setShowRule(false)} />}
      {edgeIsOpen && edge && <PageTransitionPicker
        edgeLabel={`بین صفحهٔ ${formatNumber(toIndex)} و ${formatNumber(toIndex + 1)}`}
        selected={transitionForPages(state.pages.map(page => page.data), toIndex - 1, toIndex) ?? engine.defaultPageTransition}
        onSelect={kind => engine.setPageTransition(edge.from, edge.to, kind)}
        onClose={closeTransitions} />}
      <Dialog
        open={showOverview}
        onClose={() => setShowOverview(false)}
        title="نمای شبکه‌ای صفحات"
        width="max-w-3xl"
      >
        <ol
          dir="rtl"
          aria-label="همهٔ صفحات"
          aria-busy={overviewBusy}
          className="grid max-h-[60dvh] grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3 md:grid-cols-4"
        >
          {state.pages.map((page, index) => {
            const active = index === state.activePage;
            return (
              <li key={page.id} className="min-w-0">
                <button
                  type="button"
                  disabled={overviewBusy}
                  aria-current={active ? "page" : undefined}
                  aria-label={`رفتن به صفحهٔ ${formatNumber(index + 1)}${page.name ? `، ${page.name}` : ""}`}
                  onClick={() => void editFromOverview(() => engine.gotoPage(index))}
                  className={`block w-full overflow-hidden rounded-xl border-2 bg-white text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${active ? "border-brand-600" : "border-ink-200 hover:border-brand-500"}`}
                >
                  <DesignPreview
                    page={page.data}
                    width={state.width}
                    height={state.height}
                    fit="contain"
                    maxSize={320}
                    alt=""
                    className="h-28 bg-brand-50 sm:h-32"
                  />
                  <span className={`flex min-w-0 items-center justify-between gap-1 border-t px-2 py-2 text-xs font-semibold ${active ? "border-brand-200 bg-brand-50 text-brand-700" : "border-ink-100 text-ink-700"}`}>
                    <span className="truncate">صفحهٔ {formatNumber(index + 1)}{page.name ? `، ${page.name}` : ""}</span>
                    {active && <span className="shrink-0 text-[10px]">فعلی</span>}
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              disabled={overviewBusy}
              onClick={() => void editFromOverview(() => engine.addPage(state.pages.length - 1))}
              className="flex h-full min-h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/60 px-2 text-xs font-semibold text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-700"
            >
              <Plus size={22} aria-hidden="true" />
              افزودن صفحه
            </button>
          </li>
        </ol>
      </Dialog>
    </footer>
  );
}
