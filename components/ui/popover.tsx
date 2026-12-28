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
  placement = "vertical",
  role = "dialog",
  className = "",
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  label: string;
  align?: "start" | "end" | "center";
  placement?: "vertical" | "inline";
  role?: "dialog" | "menu";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const anchor = triggerRef.current;
    const panel = panelRef.current;
    if (!open || !anchor || !panel) return;

    const reposition = () => {
      const rect = anchor.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        setOpen(false);
        return;
      }
      const { clientWidth, clientHeight } = document.documentElement;
      const rtl = getComputedStyle(anchor).direction === "rtl";
      panel.dir = rtl ? "rtl" : "ltr";
      panel.style.maxWidth = Math.max(0, clientWidth - GAP * 2) + "px";
      const width = panel.offsetWidth;
      const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
      const maxViewportHeight = Math.max(0, clientHeight - GAP * 2);
      const clampX = (value: number) => Math.max(GAP, Math.min(value, clientWidth - width - GAP));
      const place = (left: number, top: number, maxHeight: number) => {
        panel.style.maxHeight = maxHeight + "px";
        panel.style.left = clampX(left) + "px";
        panel.style.top = Math.max(GAP, Math.min(top, clientHeight - Math.min(height, maxHeight) - GAP)) + "px";
      };
      if (placement === "inline") {
        const leftSide = rect.left - GAP - width;
        const rightSide = rect.right + GAP;
        const preferred = rtl ? leftSide : rightSide;
        const alternate = rtl ? rightSide : leftSide;
        const fits = (value: number) => value >= GAP && value + width <= clientWidth - GAP;
        const left = fits(preferred) ? preferred : fits(alternate) ? alternate : null;
        if (left !== null) {
          place(left, rect.bottom - Math.min(height, maxViewportHeight), maxViewportHeight);
          return;
        }
      }
      const below = Math.max(0, clientHeight - rect.bottom - GAP * 2);
      const above = Math.max(0, rect.top - GAP * 2);
      const opensAbove = height > below && above > below;
      const maxHeight = Math.min(maxViewportHeight, opensAbove ? above : below);
      const alignRight = align === "start" ? rtl : !rtl;
      const left = align === "center"
        ? rect.left + (rect.width - width) / 2
        : alignRight ? rect.right - width : rect.left;
      place(left, opensAbove ? rect.top - GAP - Math.min(height, maxHeight) : rect.bottom + GAP, maxHeight);
    };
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
  }, [align, open, placement]);

  return (
    <div ref={triggerRef} className="relative shrink-0">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && createPortal(
        <div
          ref={panelRef}
          role={role}
          aria-label={label}
          className={"fixed overflow-auto " + (role === "menu"
            ? "z-[60] border border-white/10 bg-[#2b2833] text-white shadow-2xl "
            : "z-40 w-max rounded-xl bg-white p-3 shadow-pop ring-1 ring-ink-100 ") + className}
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>,
        document.body,
      )}
    </div>
  );
}
