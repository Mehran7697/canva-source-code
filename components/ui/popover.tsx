"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const GAP = 8;
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]';

/** Minimal disclosure popover: closes on outside click and Escape. */
export function Popover({
  trigger,
  children,
  label,
  align = "start",
  className = "",
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  label: string;
  align?: "start" | "end" | "center";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const anchor = triggerRef.current;
    const panel = panelRef.current;
    if (!open || !anchor || !panel) return;

    function positionPanel(anchor: HTMLElement, panel: HTMLElement) {
      const rect = anchor.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const below = Math.max(0, clientHeight - rect.bottom - GAP * 2);
      const above = Math.max(0, rect.top - GAP * 2);
      const opensAbove = panel.scrollHeight > below && above > below;
      const width = panel.offsetWidth;
      const rtl = getComputedStyle(panel).direction === "rtl";
      const alignRight = align === "start" ? rtl : !rtl;
      let left = alignRight ? rect.right - width : rect.left;
      if (align === "center") left = rect.left + (rect.width - width) / 2;

      panel.style.maxHeight = `${opensAbove ? above : below}px`;
      panel.style.left = `${Math.max(GAP, Math.min(left, clientWidth - width - GAP))}px`;
      panel.style.top = `${opensAbove ? rect.top - GAP - panel.offsetHeight : rect.bottom + GAP}px`;
    }

    const reposition = () => positionPanel(anchor, panel);
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !anchor.contains(e.target) && !panel.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (panel.contains(document.activeElement)) anchor.querySelector<HTMLElement>(FOCUSABLE)?.focus();
        setOpen(false);
      }
      if (e.key === "Tab" && !e.shiftKey && anchor.contains(document.activeElement)) {
        const firstControl = panel.querySelector<HTMLElement>(FOCUSABLE);
        if (firstControl) {
          e.preventDefault();
          firstControl.focus();
        }
      }
    };
    reposition();
    const observer = new ResizeObserver(reposition);
    observer.observe(anchor);
    observer.observe(panel);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [align, open]);

  return (
    <div ref={triggerRef} className="relative shrink-0">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && createPortal(
        <div ref={panelRef} role="dialog" aria-label={label} className={`fixed z-40 w-max max-w-[calc(100vw-16px)] overflow-auto rounded-xl bg-white p-3 shadow-pop ring-1 ring-ink-100 ${className}`}>
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>,
        document.body,
      )}
    </div>
  );
}
