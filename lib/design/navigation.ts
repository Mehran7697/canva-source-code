import type { DesignDoc, PosterField, SerializedObject } from "./types";
import { presetById } from "./presets";
import { canBindPosterField, posterButtonFrameColor } from "./poster-fields";

export const POSTER_BUTTON_ACTIONS = [
  ["next", "صفحهٔ بعد"], ["previous", "صفحهٔ قبل"],
  ["download", "دانلود همین صفحه به‌صورت PNG"], ["share", "اشتراک‌گذاری تصویر پوستر"], ["invite", "دعوت با پیوند پوستر"],
] as const;

export type PosterButtonAction = (typeof POSTER_BUTTON_ACTIONS)[number][0];

export function isPosterButtonAction(target: string): target is PosterButtonAction {
  return POSTER_BUTTON_ACTIONS.some(([action]) => action === target);
}

export function isPosterUtilityAction(target: string): target is "download" | "share" | "invite" | "restart" {
  return target === "download" || target === "share" || target === "invite" || target === "restart";
}

export function posterInvitationUrl(location: string): string {
  const url = new URL(location);
  url.pathname = url.pathname.replace(/\/create\/?$/, "");
  url.search = "";
  url.hash = "";
  return url.href;
}

export function boundPosterButton(layer: SerializedObject, fields: ReadonlyMap<string, PosterField>) {
  const variable = fields.get(String(layer.posterFieldId ?? ""));
  if (variable?.kind !== "button" || !variable.button || !canBindPosterField("button", String(layer.type))) return;
  const color = posterButtonFrameColor(layer);
  return color ? { ...variable.button, color } : variable.button;
}

export function usesPosterButtonSkin(layer: SerializedObject): boolean {
  return String(layer.type).toLowerCase() === "rect" ||
    Array.isArray(layer.objects) && (layer.objects as SerializedObject[]).some((child) => child.name === "__posterButtonBackground");
}

export function hasNavigation(doc: DesignDoc): boolean {
  const fields = new Map(doc.posterFields?.map((field) => [field.id, field]));
  function contains(layers: SerializedObject[]): boolean {
    return layers.some(layer => layer.visible !== false && (
      Boolean(boundPosterButton(layer, fields)) ||
      typeof layer.clickTarget === "string" && layer.clickTarget.length > 0 ||
      Array.isArray(layer.objects) && contains(layer.objects)));
  }
  return doc.pages.some(page => contains(page.objects));
}

/** Keep the review shell for ordinary designs, not audience-facing posters. */
export function isPosterShare(doc: DesignDoc): boolean {
  const poster = presetById("poster");
  return doc.posterLayout === "responsive" || Boolean(doc.posterFields?.length) || hasNavigation(doc) ||
    Boolean(poster && doc.width === poster.width && doc.height === poster.height);
}

export function destination(doc: DesignDoc, index: number, target: string): number | undefined {
  if (isPosterUtilityAction(target)) return;
  const next = target === "next" ? index + 1 : target === "previous" ? index - 1 : doc.pages.findIndex(page => page.id === target);
  return next >= 0 && next < doc.pages.length && next !== index ? next : undefined;
}
