"use client";

import { Camera } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { DesignPreview } from "@/components/design-preview";
import { boundPosterButton, usesPosterButtonSkin } from "@/lib/design/navigation";
import { createPosterLayout } from "@/lib/design/responsive-poster";
import { canBindPosterField, PHOTO_TYPES, posterFrameFontSize, posterFrameSize, POSTER_TEXT_FORMATS } from "@/lib/design/poster-fields";
import type { PageData, PosterField, SerializedObject } from "@/lib/design/types";

type Placement = {
  field: PosterField;
  readOnly?: boolean;
  width: number;
  height: number;
  transform: string;
  style: CSSProperties;
};

export type PosterEntries = Record<string, string>;
export type PosterPhotos = Record<string, { file: File; url: string }>;

export function findInlineFields(objects: SerializedObject[], fields: ReadonlyMap<string, PosterField>, result: Set<string>) {
  for (const layer of objects) {
    if (layer.visible === false || layer.clickTarget || layer.showValue || boundPosterButton(layer, fields)) continue;
    const field = fields.get(String(layer.posterFieldId ?? ""));
    if (field && field.kind !== "button" && canBindPosterField(field.kind, String(layer.type))) result.add(field.id);
    if (Array.isArray(layer.objects)) findInlineFields(layer.objects as SerializedObject[], fields, result);
  }
}

export function PosterPage({
  page, layoutPage, width, height, alt, fields, entries, photos, disabled, onEntry, onPhoto, onLayoutError, onNavigate, canNavigate, bare = false, responsive = false,
}: {
  page: PageData;
  layoutPage: PageData;
  width: number;
  height: number;
  alt: string;
  fields: ReadonlyMap<string, PosterField>;
  entries: PosterEntries;
  photos: PosterPhotos;
  disabled: boolean;
  onEntry: (field: PosterField, value: string) => void;
  onPhoto: (field: PosterField, file: File) => void;
  onLayoutError: () => void;
  onNavigate?: (target: string, validate: boolean) => void;
  bare?: boolean;
  responsive?: boolean;
  canNavigate?: (target: string) => boolean;
}) {
  const pageRef = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const canvas = useMemo(() => responsive && bounds.width && bounds.height
    ? createPosterLayout(width, height, bounds.width, bounds.height)
    : null, [responsive, width, height, bounds]);
  const displayPage = useMemo(() => canvas ? canvas.reflow(page) : page, [canvas, page]);
  const controlPage = useMemo(() => canvas ? canvas.reflow(layoutPage) : layoutPage, [canvas, layoutPage]);
  const displayWidth = canvas?.width ?? width;
  const displayHeight = canvas?.height ?? height;
  const scale = bounds.width / displayWidth;
  type Action = { label: string; target: string; validate: boolean; style: CSSProperties; skin?: { color: string; ink: string; height: number } };
  const [controls, setControls] = useState<{ page: PageData; actions: Action[]; placements: Placement[] } | null>(null);
  const actions = controls?.page === controlPage ? controls.actions : [];
  const placements = controls?.page === controlPage ? controls.placements : [];

  useEffect(() => {
    const element = pageRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds((previous) => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (responsive && !canvas) return;
    let cancelled = false;
    async function placeFields() {
      const [{ Group, FabricText }, { configureFabric, collectFonts, enlivenSafe }, { loadFonts }] = await Promise.all([
        import("fabric"),
        import("@/components/editor/fabric-setup"),
        import("@/lib/design/fonts"),
      ]);
      if (cancelled) return;
      configureFabric();
      await loadFonts(collectFonts(controlPage.objects));
      if (cancelled) return;
      const objects = await enlivenSafe(controlPage.objects);
      const buttons: Action[] = [];
      const next: Placement[] = [];
      function visit(object: (typeof objects)[number], visible: boolean) {
        if (!visible || !object.visible) return;
        const frame = { type: object.type, posterFieldId: object.posterFieldId,
          objects: object instanceof Group ? object.getObjects().map((child) => ({ type: child.type, name: child.name, fill: child.fill })) : undefined };
        const button = object.posterFieldId ? boundPosterButton(frame, fields) : undefined;
        const target = button?.target ?? object.clickTarget;
        if (typeof target === "string" && target) {
          const [a, b, c, d, x, y] = object.calcTransformMatrix();
          const { width: w, height: h } = posterFrameSize(object.width, object.height);
          buttons.push({ target, validate: button?.validate ?? Boolean(object.checkInputs),
            label: button?.caption || (object instanceof FabricText && object.text) || object.name || "رفتن به صفحه",
            style: { width: w, height: h, transform: `matrix(${a},${b},${c},${d},${x-(a*w+c*h)/2},${y-(b*w+d*h)/2})` },
            ...(button && usesPosterButtonSkin(frame) ? { skin: { color: button.color, ink: button.ink, height: h } } : {}) });
          return;
        }
        const binding = fields.get(object.posterFieldId ?? "");
        const field = object.showValue && binding?.kind !== "photo" ? undefined : binding;
        const type = object.type.toLowerCase();
        if (field && field.kind !== "button" && canBindPosterField(field.kind, type)) {
          const [a, b, c, d, x, y] = object.calcTransformMatrix();
          const { width: w, height: h } = posterFrameSize(object.width, object.height);
          const style: CSSProperties = object instanceof FabricText ? {
            color: typeof object.fill === "string" ? object.fill : undefined,
            fontFamily: object.fontFamily,
            fontSize: object.fontSize,
            fontWeight: object.fontWeight,
            fontStyle: object.fontStyle,
            lineHeight: object.lineHeight * 1.13,
            letterSpacing: object.charSpacing * object.fontSize / 1000,
            textAlign: object.textAlign.startsWith("justify") ? "justify" : object.textAlign as CSSProperties["textAlign"],
            textDecoration: [object.underline && "underline", object.linethrough && "line-through"].filter(Boolean).join(" "),
            opacity: object.getObjectOpacity(),
          } : {
            fontSize: posterFrameFontSize(w, h),
            textAlign: "center",
            color: "#111827",
            borderRadius: type === "circle" || type === "ellipse" ? "50%" : type === "rect" && "rx" in object && typeof object.rx === "number" ? object.rx : 0,
            opacity: object.getObjectOpacity(),
          };
          next.push({ field, readOnly: Boolean(object.showValue), width: w, height: h, style, transform: `matrix(${a},${b},${c},${d},${x - (a * w + c * h) / 2},${y - (b * w + d * h) / 2})` });
        }
        if (object instanceof Group) object.getObjects().forEach((child) => visit(child, object.visible));
      }
      try {
        if (cancelled) return;
        objects.forEach((object) => visit(object, true));
        const expected = new Set<string>();
        findInlineFields(controlPage.objects, fields, expected);
        if ([...expected].some((id) => !next.some(({ field }) => field.id === id))) onLayoutError();
        setControls({ page: controlPage, actions: buttons, placements: next });
      } finally {
        objects.forEach((object) => object.dispose());
      }
    }
    void placeFields().catch(() => { if (!cancelled) onLayoutError(); });
    return () => { cancelled = true; };
  }, [canvas, responsive, controlPage, fields, onLayoutError]);

  return (
    <div ref={pageRef} className={bare ? "poster-frame relative isolate overflow-hidden" : "relative isolate overflow-hidden rounded-lg bg-white shadow-panel ring-1 ring-ink-100"}
      style={bare ? { aspectRatio: `${width} / ${height}` } : undefined}>
      {(!responsive || canvas) && <DesignPreview className={bare ? "poster-art" : undefined} page={displayPage} width={displayWidth} height={displayHeight} alt={alt} maxSize={1600} />}
      {scale > 0 && (
        <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: displayWidth, height: displayHeight, transform: `scale(${scale})` }}>
          {placements.map(({ field, readOnly, width, height, transform, style }, index) => {
            const common = "block w-full border-0 bg-transparent outline-none";
            if (readOnly && field.kind === "photo") {
              if (!photos[field.id]) return null;
              return <div key={index} className="absolute left-0 top-0 origin-top-left overflow-hidden" style={{ width, height, transform, ...style }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- local audience image */}
                <img src={photos[field.id].url} alt={field.label} className="h-full w-full object-cover" />
              </div>;
            }
            return (
              <div key={index} className="pointer-events-auto absolute left-0 top-0 origin-top-left outline outline-2 outline-brand-500 focus-within:outline-4"
                style={{ width, minHeight: height, transform }}>
                {field.kind === "photo" ? (
                  <label className="relative grid w-full cursor-pointer place-items-center overflow-hidden bg-white/70 text-ink-900"
                    style={{ height, ...style }}>
                    {photos[field.id] ? (
                      // User-selected local file, previewed before the canvas is exported.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photos[field.id].url} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span className="flex flex-col items-center text-center font-medium" style={{ fontSize: Math.min(width, height) * 0.13 }}>
                        <Camera aria-hidden size={Math.min(width, height) * 0.24} />
                        {field.label}
                      </span>
                    )}
                    <input type="file" aria-label={field.label} aria-required={field.required} accept={PHOTO_TYPES.join(",")} disabled={disabled}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) onPhoto(field, file);
                        event.target.value = "";
                      }} />
                  </label>
                ) : field.kind === "choice" ? (
                  <select className={common} style={{ ...style, minHeight: height }} dir="auto" aria-label={field.label}
                    aria-required={field.required} disabled={disabled} value={entries[field.id] ?? ""}
                    onChange={(event) => onEntry(field, event.target.value)}>
                    <option value="">{field.label}</option>
                    {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : field.kind === "text" ? (
                  <textarea rows={1} className={`${common} resize-none overflow-hidden p-0 placeholder:text-current placeholder:opacity-70`}
                    style={{ ...style, minHeight: height, fieldSizing: "content" } as CSSProperties} dir="auto"
                    aria-label={field.label} aria-required={field.required} placeholder={field.textFormat ? `${field.label} · ${POSTER_TEXT_FORMATS[field.textFormat]}` : field.label} disabled={disabled} maxLength={200}
                    inputMode={field.textFormat === "digits" ? "numeric" : undefined}
                    value={entries[field.id] ?? ""} onChange={(event) => onEntry(field, event.target.value)} />
                ) : (
                  <input className={`${common} p-0 placeholder:text-current placeholder:opacity-70`} style={{ ...style, minHeight: height }} dir="auto"
                    aria-label={field.label} aria-required={field.required} placeholder={field.label} disabled={disabled} maxLength={200}
                    type={field.kind === "mobile" ? "tel" : "text"} inputMode={field.kind === "nationalId" ? "numeric" : undefined}
                    value={entries[field.id] ?? ""} onChange={(event) => onEntry(field, event.target.value)} />
                )}
              </div>
            );
          })}
          {onNavigate && actions.map((action, index) => <button key={index} type="button" aria-label={action.label}
            disabled={disabled || !canNavigate?.(action.target)}
            style={action.skin ? { ...action.style, backgroundColor: action.skin.color, color: action.skin.ink,
              fontSize: Math.min(action.skin.height * 0.39, 24 / scale),
              paddingInline: Math.min(12 / scale, Number(action.style.width) * 0.08),
              borderRadius: Math.min(action.skin.height * 0.27, 16 / scale) } : action.style}
            className={`pointer-events-auto absolute left-0 top-0 origin-top-left cursor-pointer focus-visible:outline-4 focus-visible:outline-brand-600 disabled:cursor-default${action.skin ? " flex items-center justify-center overflow-hidden text-center font-bold leading-tight shadow-sm enabled:active:brightness-90" : ""}`}
            onClick={() => onNavigate(action.target, action.validate)} dir="auto">{action.skin ? action.label : null}</button>)}
        </div>
      )}
    </div>
  );
}
