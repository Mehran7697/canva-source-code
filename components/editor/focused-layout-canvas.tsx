"use client";

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { MoveDiagonal } from "lucide-react";
import { useEditor } from "./editor-context";
import type { EditorEngine } from "./engine";

export function removeFocusedElement(engine: EditorEngine, notify: (message:string,tone?:"info"|"error")=>void): boolean {
  const selected = engine.getState().selection;
  if (!selected || selected.locked) return false;
  const page = engine.getState().pages[engine.activeIndex]?.data;
  const active = engine.canvas.getActiveObjects();
  if (page?.flowRule && active.some(object=>object.posterFieldId===page.flowRule?.fieldId||object.posterTextInput&&object.posterTextBindings?.some(binding=>binding.fieldId===page.flowRule?.fieldId))) {
    notify("این گزینه به شرط مسیر متصل است. ابتدا شرط مسیر را تغییر بده.", "error");
    return false;
  }
  engine.deleteSelection();
  return true;
}


/**
 * Reuse the very same Fabric canvas, document, history and autosave as professional mode.
 * Only its DOM host and interaction mode change. No second canvas or snapshot is saved.
 */
export function FocusedLayoutCanvas({ pageNumber, busy }: { pageNumber: string; busy: boolean }) {
  const { engine, state, notify } = useEditor();
  const hostRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const selection = state.selection;

  useLayoutEffect(() => {
    const host = hostRef.current;
    const surface = surfaceRef.current;
    const wrapper = engine.canvas.wrapperEl;
    const previousHost = wrapper.parentElement;
    if (!host || !surface || !previousHost) return;
    host.appendChild(wrapper);
    engine.setFocusedLayout(true);

    const fit = () => {
      const { width, height } = engine.size;
      if (!host.clientWidth || !host.clientHeight) return;
      const zoom = Math.min(host.clientWidth / width, host.clientHeight / height);
      if (Math.abs(engine.getZoom() - zoom) > 0.0001) engine.setZoom(zoom);
      else {
        engine.canvas.calcOffset();
        engine.canvas.requestRenderAll();
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    const onOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || surface.contains(event.target) || !engine.getState().selection) return;
      if (event.target.closest("[data-focused-selection-panel], [data-campaign-details], [data-focused-tool-tabs], [data-selection-actions], [role=dialog], [role=menu], dialog[open]")) return;
      const focused=document.activeElement;
      if (focused instanceof HTMLElement && focused.closest("[data-focused-selection-panel]")) focused.blur();
      engine.deselect();
    };
    const stopEditing=engine.canvas.on("text:editing:exited",()=>requestAnimationFrame(()=>{if(document.activeElement===document.body&&engine.canvas.getActiveObject())surfaceRef.current?.focus({preventScroll:true})}));
    document.addEventListener("pointerdown", onOutside, true);
    return () => {
      observer.disconnect();
      stopEditing();
      document.removeEventListener("pointerdown", onOutside, true);
      engine.setFocusedLayout(false);
      if (wrapper.parentElement === host && previousHost.isConnected) previousHost.appendChild(wrapper);
      engine.canvas.calcOffset();
    };
  }, [engine]);

  const remove = () => {
    if (!busy && removeFocusedElement(engine, notify)) surfaceRef.current?.focus({ preventScroll: true });
  };

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing || busy || (event.target instanceof Element && event.target.closest("button,input,textarea,select,[contenteditable=true]"))) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === "KeyZ" || event.code === "KeyY")) {
      event.preventDefault();
      if (!event.repeat) void (event.shiftKey || event.code === "KeyY" ? engine.redo() : engine.undo());
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape") { event.preventDefault(); engine.deselect(); return; }
    if (!engine.getState().selection || engine.getState().selection?.locked) return;
    if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); remove(); return; }
    const step = event.shiftKey ? 20 : 2;
    const x = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const y = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    if (x || y) { event.preventDefault(); engine.nudge(x, y); }
  }

  return <div ref={surfaceRef} data-focused-layout-canvas data-focused-busy={busy?"true":undefined} tabIndex={0} role="group"
    aria-label="بوم قابل ویرایش؛ المان را انتخاب کن، بکش یا با کلیدهای جهت جابه‌جا کن. حذف با Delete."
    className="relative w-full overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
    style={{aspectRatio: state.width / state.height}} onKeyDown={onKeyDown}
    onPointerDownCapture={event => {
      if (event.target instanceof HTMLCanvasElement&&!engine.isEditingText()) surfaceRef.current?.focus({ preventScroll: true });
    }}>
    <div ref={hostRef} dir="ltr" className={`absolute inset-0 flex items-center justify-center overflow-hidden bg-white ${busy?"pointer-events-none":""}`} />
    <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full border border-white/35 bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm backdrop-blur-md">صفحهٔ {pageNumber}</span>
    <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
      {selection?.editingText&&<button type="button" aria-label="پایان ویرایش متن و تغییر اندازه" title="پایان ویرایش متن و تغییر اندازه (Esc)" onClick={()=>{engine.finishTextEditing();surfaceRef.current?.focus({preventScroll:true})}} className="grid h-8 w-8 place-items-center rounded-full border border-white/35 bg-black/45 text-white shadow-sm backdrop-blur-md hover:bg-black/65"><MoveDiagonal size={16}/></button>}
    </div>
  </div>;
}
