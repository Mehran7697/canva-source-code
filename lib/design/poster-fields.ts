import { PERSIAN_FONT } from "@/lib/i18n";
import { ALLOWED_OBJECT_TYPES, type DesignDoc, type PosterField, type SerializedObject } from "./types";

export const POSTER_FIELD_LABELS = {
  text: "متن کوتاه",
  photo: "عکس",
  button: "دکمه",
  choice: "تک‌انتخابی",
  nationalId: "کد ملی",
  mobile: "شمارهٔ همراه",
} as const;

export const POSTER_TEXT_FORMATS = { fa: "حروف فارسی", en: "حروف انگلیسی", digits: "فقط رقم" } as const;

const PERSIAN_LETTER = /[اآبپتثجچحخدذرزژسشصضطظعغفقکكگلمنوهیيءأؤئإۀ]/u;
const TEXT_PATTERNS = {
  fa: /^[اآبپتثجچحخدذرزژسشصضطظعغفقکكگلمنوهیيءأؤئإۀًٌٍَُِّْ‌ٔ \r\n\-’']+$/u,
  en: /^[A-Za-z \r\n\-’']+$/,
  digits: /^[0-9۰-۹٠-٩]+$/u,
};

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
type PosterValue = string | ImageBitmap;

export function isPosterTextLayer(layerType: string): boolean {
  return ["textbox", "text", "itext", "i-text"].includes(layerType.toLowerCase());
}

export type PosterTextBinding = { token: string; fieldId: string };

export function canInsertPosterText(field: PosterField): boolean {
  return field.showOnPoster && field.kind !== "photo" && field.kind !== "button";
}

/** Explicit, per-layer interactive tokens; CSV templates are not changed. */
export function posterTextBindings(layer: SerializedObject): PosterTextBinding[] {
  if (!isPosterTextLayer(String(layer.type)) || !Array.isArray(layer.posterTextBindings)) return [];
  return layer.posterTextBindings.slice(0, 30).filter((entry): entry is PosterTextBinding =>
    !!entry && typeof entry.token === "string" && entry.token.length <= 100 &&
    (/^\{\{[^{}\r\n]+\}\}$/.test(entry.token) || (layer.posterTextInput === true && entry.token === "…")) && typeof entry.fieldId === "string");
}

export function canTypePosterText(field: PosterField): boolean {
  return canInsertPosterText(field) && (field.kind !== "choice" || field.choiceView !== "checkboxes");
}

export function posterSentenceInputFields(layer: SerializedObject, fields: ReadonlyMap<string, PosterField>): PosterField[] {
  if (layer.posterTextInput !== true || typeof layer.text !== "string" || layer.posterFieldId || layer.clickTarget) return [];
  const text = layer.text;
  const ids = new Set(posterTextBindings(layer).filter(binding => text.includes(binding.token)).map(binding => binding.fieldId));
  return [...ids].flatMap(id => {
    const field = fields.get(id);
    return field && canTypePosterText(field) ? [field] : [];
  });
}

/** Split a sentence into literal text and linked blanks without evaluating user input. */
export function posterSentenceParts(text: string, bindings: PosterTextBinding[]): { text: string; fieldId?: string }[] {
  const tokens = new Map(bindings.map(binding => [binding.token, binding.fieldId]));
  return text.split(tokens.has("…") ? /(\{\{[^{}\r\n]+\}\}|…)/g : /(\{\{[^{}\r\n]+\}\})/g).filter(Boolean).map(part => ({ text: part, fieldId: tokens.get(part) }));
}

export type PosterComputedText =
  | { kind: "choice-result"; ids: string[]; outcomes: string[]; pending: string }
  | { kind: "completed-count"; groups: string[][]; suffix: string }
  | { kind: "completion-status"; ids: string[]; pending: string; complete: string; lockedBy?: string[]; locked?: string };
export type PosterVisibility = { fieldId: string; equals: string } | { groups: string[][]; atLeast: number };
export function computedPosterIds(layer: SerializedObject): string[] {
  const rule = layer.posterComputed as PosterComputedText | undefined;
  if (!rule || typeof rule !== "object") return [];
  const valid = (ids: unknown): string[] => Array.isArray(ids) ? ids.slice(0, 30).filter((id): id is string => typeof id === "string") : [];
  if (rule.kind === "completed-count" && Array.isArray(rule.groups)) return rule.groups.slice(0, 30).flatMap(valid);
  if (rule.kind === "choice-result" || rule.kind === "completion-status") return [...valid(rule.ids), ...valid(rule.kind === "completion-status" ? rule.lockedBy : [])];
  return [];
}
const completedChoices = (ids: string[], fields: ReadonlyMap<string, PosterField>, values: ReadonlyMap<string, PosterValue>) =>
  Array.isArray(ids) && ids.length > 0 && ids.length <= 30 && ids.every(id => {
    const field = fields.get(id), value = values.get(id);
    return field?.kind === "choice" && typeof value === "string" && field.options.includes(value);
  });
export function computedPosterText(layer: SerializedObject, fields: ReadonlyMap<string, PosterField>, values: ReadonlyMap<string, PosterValue>): string | undefined {
  const rule = layer.posterComputed as PosterComputedText | undefined;
  if (!rule || !isPosterTextLayer(String(layer.type))) return;
  if (rule.kind === "choice-result" && Array.isArray(rule.outcomes) && rule.outcomes.length > 0 && rule.outcomes.length <= 30) {
    if (!completedChoices(rule.ids, fields, values)) return typeof rule.pending === "string" ? rule.pending : "";
    const sum = rule.ids.reduce((total,id) => total + fields.get(id)!.options.indexOf(values.get(id) as string), 0);
    const result = rule.outcomes[sum % rule.outcomes.length];
    return typeof result === "string" ? result : "";
  }
  if (rule.kind === "completion-status") {
    if (completedChoices(rule.ids, fields, values)) return typeof rule.complete === "string" ? rule.complete : "";
    if (rule.lockedBy?.length && !completedChoices(rule.lockedBy, fields, values)) return typeof rule.locked === "string" ? rule.locked : "";
    return typeof rule.pending === "string" ? rule.pending : "";
  }
  if (rule.kind === "completed-count" && Array.isArray(rule.groups)) {
    const groups = rule.groups.slice(0,30);
    const count = groups.filter(ids => completedChoices(ids, fields, values)).length;
    return count.toLocaleString("fa-IR") + " از " + groups.length.toLocaleString("fa-IR") + (typeof rule.suffix === "string" ? rule.suffix : "");
  }
}
export function posterTextToken(field: PosterField, bindings: PosterTextBinding[]): string {
  const prior = bindings.find(item => item.fieldId === field.id);
  if (prior) return prior.token;
  const label = field.label.replace(/[{}\r\n]/g, "").trim() || "متغیر";
  let token = "{{" + label + "}}", n = 2;
  while (bindings.some(item => item.token === token)) token = "{{" + label + " " + n++ + "}}";
  return token;
}

export function canBindPosterField(_kind: PosterField["kind"], layerType: string): boolean {
  return ALLOWED_OBJECT_TYPES.has(layerType.toLowerCase());
}

/** Give lines and other flat graphics a usable target without changing their artwork. */
export function posterFrameSize(width: number, height: number) {
  const minimum = Math.max(1, Math.min(64, Math.max(width, height) * 0.3));
  return { width: width > 0 ? width : minimum, height: height > 0 ? height : minimum };
}

export function posterFrameFontSize(width: number, height: number): number {
  return Math.max(1, Math.min(width * 0.22, height * 0.48));
}

const frameNumber = (value: unknown, fallback = 0) => typeof value === "number" && Number.isFinite(value) ? value : fallback;

function centeredFrame(layer: SerializedObject) {
  const width = frameNumber(layer.width), height = frameNumber(layer.height);
  const sx = Math.abs(frameNumber(layer.scaleX, 1)), sy = Math.abs(frameNumber(layer.scaleY, 1));
  const angle = frameNumber(layer.angle) * Math.PI / 180;
  const stroke = frameNumber(layer.strokeWidth);
  const before = layer.strokeUniform ? 0 : stroke;
  const after = layer.strokeUniform ? stroke : 0;
  const kx = Math.tan(frameNumber(layer.skewX) * Math.PI / 180);
  const ky = Math.tan(frameNumber(layer.skewY) * Math.PI / 180);
  const dw = sx * (Math.abs(1 + kx * ky) * (width + before) + Math.abs(kx) * (height + before)) + after;
  const dh = sy * (Math.abs(ky) * (width + before) + height + before) + after;
  const origin = (value: unknown) => value === "left" || value === "top" ? 0 : value === "right" || value === "bottom" ? 1 : frameNumber(value, 0.5);
  const dx = dw * (0.5 - origin(layer.originX)), dy = dh * (0.5 - origin(layer.originY));
  return {
    left: frameNumber(layer.left) + Math.cos(angle) * dx - Math.sin(angle) * dy,
    top: frameNumber(layer.top) + Math.sin(angle) * dx + Math.cos(angle) * dy,
    originX: "center", originY: "center",
    angle: layer.angle, skewX: layer.skewX, skewY: layer.skewY,
    scaleX: sx, scaleY: sy, flipX: layer.flipX, flipY: layer.flipY,
    visible: layer.visible, opacity: layer.opacity,
  };
}

/** Older toolbar edits could paint the generated frame without updating its variable. */
export function posterButtonFrameColor(layer: SerializedObject): string | undefined {
  if (String(layer.type).toLowerCase() !== "group" || !Array.isArray(layer.objects)) return;
  const background = (layer.objects as SerializedObject[]).find((child) =>
    child?.name === "__posterButtonBackground" && String(child.type).toLowerCase() === "rect");
  const color = background?.fill;
  if (typeof color !== "string") return;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) return "#" + [...color.slice(1)].map((digit) => digit + digit).join("");
}

/** Preserve the canvas appearance of named buttons on pages not currently open. */
export function buttonFrameWithColors(layer: SerializedObject, field: PosterField, updateCaption = false): SerializedObject {
  if (field.kind !== "button" || !field.button) return layer;
  const { color, ink } = field.button;
  const bound = layer.posterFieldId === field.id;
  const type = String(layer.type).toLowerCase();
  if (bound && type === "rect") return { ...layer, fill: color };
  if (!Array.isArray(layer.objects)) return layer;
  return { ...layer, objects: (layer.objects as SerializedObject[]).map((child) => {
    if (bound && child.name === "__posterButtonBackground") return { ...child, fill: color };
    if (bound && child.name === "__posterButtonCaption") return { ...child, fill: ink,
      ...(updateCaption ? { text: field.button?.caption, styles: {} } : {}) };
    return buttonFrameWithColors(child, field, updateCaption);
  }) };
}

/** Multi-choice inputs travel as a JSON list so option punctuation is lossless. */
export function checkboxChoices(input: string): string[] | null {
  if (!input.trim()) return [];
  if (input.length > 4_096) return null;
  try {
    const choices: unknown = JSON.parse(input);
    return Array.isArray(choices) && choices.length <= 8 && choices.every(item => typeof item === "string")
      ? choices : null;
  } catch {
    return null;
  }
}

export function readPosterText(field: PosterField, input: string): string {
  if (field.kind === "choice" && field.choiceView === "checkboxes") {
    const choices = checkboxChoices(input);
    if (!choices || new Set(choices).size !== choices.length || choices.some(option => !field.options.includes(option))) {
      throw new Error(`لطفاً گزینه‌های «${field.label}» را اصلاح کن.`);
    }
    if (!choices.length && field.required) throw new Error(`برای «${field.label}» دست‌کم یک گزینه انتخاب کن.`);
    return choices.length ? JSON.stringify(field.options.filter(option => choices.includes(option))) : "";
  }
  let value = input.trim();
  if (field.kind === "mobile" || field.kind === "nationalId") {
    value = value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15)).replace(/[\s-]/g, "");
  }
  if (!value) {
    if (field.required) throw new Error(`لطفاً «${field.label}» را تکمیل کن.`);
    return "";
  }
  if (field.kind === "text" && field.textFormat) {
    const format = field.textFormat;
    if (!TEXT_PATTERNS[format].test(value) || format === "fa" && !PERSIAN_LETTER.test(value) ||
      format === "en" && !/[a-z]/i.test(value)) {
      throw new Error(`«${field.label}» باید با قالب «${POSTER_TEXT_FORMATS[format]}» وارد شود.`);
    }
  }
  if (value.length > 200 ||
      (field.kind === "choice" && !field.options.includes(value)) ||
      (field.kind === "nationalId" && !/^\d{10}$/.test(value)) ||
      (field.kind === "mobile" && !/^(?:09|\+989)\d{9}$/.test(value))) {
    throw new Error(`لطفاً مقدار «${field.label}» را اصلاح کن.`);
  }
  return value;
}

/** Match the preview's centered object-contain: never crop or stretch a photo. */
export function posterPhotoBounds(width: number, height: number, sourceWidth: number, sourceHeight: number) {
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight };
}

function photoLayer(layer: SerializedObject, photo: ImageBitmap): SerializedObject {
  const { width, height } = posterFrameSize(frameNumber(layer.width), frameNumber(layer.height));
  const output = document.createElement("canvas");
  const frameWidth = width * Math.abs(Number(layer.scaleX ?? 1));
  const frameHeight = height * Math.abs(Number(layer.scaleY ?? 1));
  const scale = Math.min(1, 2400 / Math.max(frameWidth, frameHeight));
  output.width = Math.max(1, Math.round(frameWidth * scale));
  output.height = Math.max(1, Math.round(frameHeight * scale));
  const context = output.getContext("2d");
  if (!context) throw new Error("عکس آماده نشد.");
  context.scale(output.width / width, output.height / height);
  const type = String(layer.type).toLowerCase();
  if (type === "circle" || type === "ellipse") {
    context.beginPath();
    context.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    context.clip();
  } else if (type === "rect") {
    const radius = Math.max(0, Math.min(Number(layer.rx) || 0, Number(layer.ry) || 0, width / 2, height / 2));
    context.beginPath();
    context.roundRect(0, 0, width, height, radius);
    context.clip();
  }
  const bounds = posterPhotoBounds(width, height, photo.width, photo.height);
  context.drawImage(photo, bounds.x, bounds.y, bounds.width, bounds.height);
  return {
    ...centeredFrame(layer),
    posterFieldId: layer.posterFieldId,
    type: "Image",
    src: output.toDataURL("image/png"),
    width: output.width,
    height: output.height,
    scaleX: Number(layer.scaleX ?? 1) * width / output.width,
    scaleY: Number(layer.scaleY ?? 1) * height / output.height,
    cropX: 0,
    cropY: 0,
    filters: [],
    resizeFilter: undefined,
  };
}

export function personalizePoster(doc: DesignDoc, values: ReadonlyMap<string, PosterValue>, outputOnly = false): DesignDoc {
  const fields = new Map(doc.posterFields?.map((field) => [field.id, field]));
  function visit(layer: SerializedObject): SerializedObject[] {
    const field = typeof layer.posterFieldId === "string" ? fields.get(layer.posterFieldId) : undefined;
    const art = Array.isArray(layer.objects) ? { ...layer, objects: (layer.objects as SerializedObject[]).flatMap(visit) } : layer;
    const condition = layer.posterVisibility as PosterVisibility | undefined;
    if (condition && typeof condition === "object" && "fieldId" in condition && typeof condition.fieldId === "string" && typeof condition.equals === "string" &&
        values.get(condition.fieldId) !== condition.equals) return [{ ...art, visible: false }];
    if (condition && typeof condition === "object" && "groups" in condition && Array.isArray(condition.groups) && typeof condition.atLeast === "number" &&
        condition.groups.slice(0,30).filter(ids => completedChoices(ids, fields, values)).length < condition.atLeast) return [{ ...art, visible: false }];
    const computed = computedPosterText(layer, fields, values);
    if (computed !== undefined) return [{ ...art, text: computed, styles: {} }];
    const bindings = posterTextBindings(layer);
    if (bindings.length && typeof layer.text === "string") {
      const byToken = new Map(bindings.map(binding => [binding.token, binding.fieldId]));
      const text = layer.text.replace(byToken.has("…") ? /\{\{[^{}\r\n]+\}\}|…/g : /\{\{[^{}\r\n]+\}\}/g, token => {
        const id = byToken.get(token);
        if (!id) return token;
        const variable = fields.get(id);
        const value = variable && canInsertPosterText(variable) ? values.get(id) : undefined;
        if (typeof value !== "string" || !value) return "…";
        return variable?.choiceView === "checkboxes" ? (checkboxChoices(value) ?? []).join("، ") || "…" : value;
      });
      return [{ ...art, text, ...(text !== layer.text ? { styles: {} } : {}) }];
    }
    if (field?.showOnPoster && canBindPosterField(field.kind, String(layer.type))) {
      const value = !outputOnly || layer.showValue ? values.get(field.id) : undefined;
      if (field.kind === "photo" && value && typeof value !== "string") return [art, photoLayer(layer, value)];
      if (field.kind !== "photo" && field.kind !== "button") {
        const content = typeof value === "string"
          ? field.choiceView === "checkboxes" ? (checkboxChoices(value) ?? []).join("، ") : value
          : "";
        if (isPosterTextLayer(String(layer.type))) return [{ ...layer, text: content, styles: {} }];
        if (content) {
          const { width, height } = posterFrameSize(frameNumber(layer.width), frameNumber(layer.height));
          return [art, { ...centeredFrame(layer), type: "Textbox", text: content, width: width * 0.94,
            fontFamily: PERSIAN_FONT, fill: "#111827", textAlign: "center",
            fontSize: posterFrameFontSize(width, height), strokeWidth: 0,
            // Mark this as foreground too when it is reflowed with the source frame.
            posterFieldId: field.id }];
        }
      }
    }
    return [art];
  }
  return { ...doc, pages: doc.pages.map((page) => ({ ...page, objects: page.objects.flatMap(visit) })) };
}

/** A shared download button exports the current design page, without controls. */
export function posterPageDownload(doc: DesignDoc, index: number): DesignDoc {
  const page = doc.pages[index];
  if (!page) throw new Error("صفحهٔ پوستر پیدا نشد.");
  const buttons = new Set((doc.posterFields ?? []).filter((field) => field.kind === "button").map((field) => field.id));
  const used = new Set<string>();
  const computedOnly = new Set<string>();
  const direct = new Set<string>();
  function visit(layers: SerializedObject[]): SerializedObject[] {
    return layers.flatMap((layer) => {
      const field = typeof layer.posterFieldId === "string" ? layer.posterFieldId : "";
      // A preset button can be unbound or ungrouped in the editor. Its
      // generated background and caption are still controls, not poster art.
      if (layer.clickTarget || buttons.has(field) ||
        layer.name === "__posterButtonBackground" || layer.name === "__posterButtonCaption") return [];
      if (field && layer.visible !== false) { used.add(field); direct.add(field); }
      if (layer.visible !== false) {
        for (const id of computedPosterIds(layer)) { used.add(id); computedOnly.add(id); }
        const condition = layer.posterVisibility as PosterVisibility | undefined;
        if (condition && typeof condition === "object" && "fieldId" in condition && typeof condition.fieldId === "string") { used.add(condition.fieldId); computedOnly.add(condition.fieldId); }
        if (condition && typeof condition === "object" && "groups" in condition && Array.isArray(condition.groups)) for (const id of condition.groups.slice(0,30).flatMap(ids => Array.isArray(ids) ? ids.slice(0,30) : [])) {
          if (typeof id === "string") { used.add(id); computedOnly.add(id); }
        }
      }
      if (layer.visible !== false && typeof layer.text === "string") {
        for (const binding of posterTextBindings(layer)) if (layer.text.includes(binding.token)) { used.add(binding.fieldId); direct.add(binding.fieldId); }
      }
      if (!Array.isArray(layer.objects)) return [layer];
      const objects = visit(layer.objects as SerializedObject[]);
      // Keep other artwork in mixed groups; omit an emptied button group.
      return layer.objects.length && !objects.length ? [] : [{ ...layer, objects }];
    });
  }
  const objects = visit(page.objects);
  return { ...doc, pages: [{ ...page, objects }], posterFields: (doc.posterFields ?? []).filter((field) => used.has(field.id)).map(field => computedOnly.has(field.id) && !direct.has(field.id) ? { ...field, required: false } : field) };
}

export async function makePersonalizedPoster(doc: DesignDoc, form: FormData): Promise<DesignDoc> {
  const values = new Map<string, PosterValue>();
  try {
    for (const field of doc.posterFields ?? []) {
      if (field.kind === "button") continue;
      const input = form.get(field.id);
      if (field.kind !== "photo") {
        const value = readPosterText(field, typeof input === "string" ? input : "");
        if (field.showOnPoster) values.set(field.id, value);
        continue;
      }

      if (!(input instanceof File) || !input.size) {
        if (field.required) throw new Error(`${field.label} is required.`);
        continue;
      }
      if (!PHOTO_TYPES.includes(input.type) || input.size > MAX_PHOTO_BYTES) {
        throw new Error(`Choose a JPEG, PNG or WebP under 10 MB for ${field.label}.`);
      }
      try {
        const bitmap = await createImageBitmap(input);
        if (field.showOnPoster) values.set(field.id, bitmap);
        else bitmap.close();
      } catch {
        throw new Error(`Could not open the photo for ${field.label}.`);
      }
    }
    return personalizePoster(doc, values);
  } finally {
    for (const value of values.values()) if (typeof value !== "string") value.close();
  }
}
