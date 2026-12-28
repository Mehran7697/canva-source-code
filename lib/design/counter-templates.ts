import { circle, rect, text } from "./builders";
import { applyParticipantCount, PARTICIPANT_COUNTER_TOKEN } from "./participant-counter";
import type { DesignDoc, PageData, SerializedObject } from "./types";

export const COUNTER_TEMPLATE_SIZE = { width: 900, height: 460 } as const;

const label = (x: number, y: number, width: number, value: string, size: number, color: string, bold = false) =>
  text(x, y, width, value, { fontSize: size, fill: color, align: "center", fontWeight: bold ? "bold" : "normal" });

const number = (x: number, y: number, width: number, size: number, color: string): SerializedObject => ({
  ...label(x, y, width, PARTICIPANT_COUNTER_TOKEN, size, color, true),
  posterParticipantCounter: true, name: "شمارندهٔ شرکت‌کنندگان",
});

export type CounterTemplateId = "counter-card" | "counter-strip";
type CounterTemplate = { id: CounterTemplateId; name: string; hint: string; objects: SerializedObject[] };

export const COUNTER_TEMPLATES: CounterTemplate[] = [
  {
    id: "counter-card", name: "شمارندهٔ شرکت‌کنندگان", hint: "کارت با عدد بزرگ؛ افزودن به همین صفحه",
    objects: [
      rect(65, 50, 770, 360, "#F3EFFC", {radius: 42, stroke: "#DDD2FC", strokeWidth: 3, name: "پس‌زمینهٔ شمارنده"}),
      circle(450, 106, 9, "#7C3AED", {name: "نشان"}),
      label(120, 122, 660, "تا الان", 40, "#5B408E", true),
      number(95, 183, 710, 105, "#6D28D9"),
      label(120, 326, 660, "نفر پوستر ساخته‌اند", 37, "#41345F", true),
    ],
  },
  {
    id: "counter-strip", name: "شمارندهٔ نواری", hint: "نوار جمع‌وجور برای شروع رویداد",
    objects: [
      rect(45, 136, 810, 188, "#E8F7F4", {radius: 36, stroke: "#C2E8DF", strokeWidth: 3, name: "پس‌زمینهٔ شمارنده"}),
      rect(70, 158, 310, 144, "#FFFFFF", {radius: 29, name: "کادر عدد"}),
      number(76, 195, 298, 48, "#176850"),
      label(405, 177, 420, "تا الان", 32, "#38675C"),
      label(402, 226, 426, "نفر پوستر ساخته‌اند", 31, "#176850", true),
    ],
  },
];

/** Preview only: show the true initial value, not the editor's editable token. */
export function counterTemplatePreview(template: CounterTemplate): PageData {
  const doc: DesignDoc = {version: 1, ...COUNTER_TEMPLATE_SIZE, pages: [{id: template.id, background: "#FFFFFF", objects: template.objects}]};
  return applyParticipantCount(doc, 0).pages[0];
}

/** Insert editable, independent layers into the active page without changing its background. */
export function counterTemplateObjects(template: CounterTemplate, width: number, height: number): SerializedObject[] {
  const factor = Math.min(width * .92 / COUNTER_TEMPLATE_SIZE.width, height * .38 / COUNTER_TEMPLATE_SIZE.height);
  return structuredClone(template.objects).map(object => ({
    ...object,
    left: (Number(object.left) - COUNTER_TEMPLATE_SIZE.width / 2) * factor + width / 2,
    top: (Number(object.top) - COUNTER_TEMPLATE_SIZE.height / 2) * factor + height / 2,
    scaleX: (Number(object.scaleX) || 1) * factor,
    scaleY: (Number(object.scaleY) || 1) * factor,
  }));
}
