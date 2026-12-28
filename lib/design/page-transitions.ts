import type { PageData, PageTransitionKind } from "./types";

export const PAGE_TRANSITIONS: { kind: PageTransitionKind; label: string }[] = [
  { kind: "none", label: "بدون افکت" },
  { kind: "dissolve", label: "محو شدن" },
  { kind: "slide", label: "لغزش" },
  { kind: "circle", label: "باز شدن دایره‌ای" },
  { kind: "color", label: "پردهٔ رنگی" },
  { kind: "line", label: "پردهٔ خطی" },
  { kind: "flow", label: "جریان" },
  { kind: "stack", label: "روی‌هم" },
  { kind: "chop", label: "برش مورب" },
];

export function transitionForPages(pages: readonly PageData[], from: number, to: number) {
  if (Math.abs(to - from) !== 1) return undefined;
  const previous = pages[Math.min(from, to)];
  const next = pages[Math.max(from, to)];
  return previous && next?.transitionFrom?.pageId === previous.id ? next.transitionFrom.kind : undefined;
}

export function hasPageTransitions(pages: readonly PageData[]) {
  return pages.some((_, i) => transitionForPages(pages, i - 1, i) !== undefined);
}

export const PAGE_TRANSITION_MS = 360;
