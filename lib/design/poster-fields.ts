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

export function readPosterText(field: PosterField, input: string): string {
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
  const cover = Math.max(width / photo.width, height / photo.height);
  const drawWidth = photo.width * cover;
  const drawHeight = photo.height * cover;
  context.drawImage(photo, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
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
    if (field?.showOnPoster && canBindPosterField(field.kind, String(layer.type))) {
      const value = !outputOnly || layer.showValue ? values.get(field.id) : undefined;
      if (field.kind === "photo" && value && typeof value !== "string") return [photoLayer(layer, value)];
      if (field.kind !== "photo" && field.kind !== "button") {
        const content = typeof value === "string" ? value : "";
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
  function visit(layers: SerializedObject[]): SerializedObject[] {
    return layers.flatMap((layer) => {
      const field = typeof layer.posterFieldId === "string" ? layer.posterFieldId : "";
      // A preset button can be unbound or ungrouped in the editor. Its
      // generated background and caption are still controls, not poster art.
      if (layer.clickTarget || buttons.has(field) ||
        layer.name === "__posterButtonBackground" || layer.name === "__posterButtonCaption") return [];
      if (field && layer.visible !== false) used.add(field);
      if (!Array.isArray(layer.objects)) return [layer];
      const objects = visit(layer.objects as SerializedObject[]);
      // Keep other artwork in mixed groups; omit an emptied button group.
      return layer.objects.length && !objects.length ? [] : [{ ...layer, objects }];
    });
  }
  const objects = visit(page.objects);
  return { ...doc, pages: [{ ...page, objects }], posterFields: (doc.posterFields ?? []).filter((field) => used.has(field.id)) };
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
