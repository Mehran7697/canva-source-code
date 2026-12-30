"use client";

import { choiceCardLayout } from "@/lib/design/choice-cards";
import { Camera } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { DesignPreview } from "@/components/design-preview";
import { boundPosterButton, usesPosterButtonSkin } from "@/lib/design/navigation";
import { createPosterLayout } from "@/lib/design/responsive-poster";
import { canBindPosterField, checkboxChoices, PHOTO_TYPES, posterFrameFontSize, posterFrameSize, posterSentenceInputFields, posterSentenceParts, POSTER_TEXT_FORMATS } from "@/lib/design/poster-fields";
import type { PageData, PosterField, SerializedObject } from "@/lib/design/types";

type Placement = {
  field: PosterField;
  readOnly?: boolean;
  theme?: "dark";
  width: number;
  height: number;
  transform: string;
  axisScaleX: number;
  axisScaleY: number;
  style: CSSProperties;
};

type SentencePlacement = { parts: ReturnType<typeof posterSentenceParts>; fieldIds: string[]; style: CSSProperties; direction: "rtl" | "ltr"; width: number; height: number; transform: string };

export type PosterEntries = Record<string, string>;
export type PosterPhotos = Record<string, { file: File; url: string }>;

export function findInlineFields(objects: SerializedObject[], fields: ReadonlyMap<string, PosterField>, result: Set<string>) {
  for (const layer of objects) {
    if (layer.visible === false || layer.clickTarget || layer.showValue || boundPosterButton(layer, fields)) continue;
    for (const variable of posterSentenceInputFields(layer, fields)) result.add(variable.id);
    const field = fields.get(String(layer.posterFieldId ?? ""));
    if (field && field.kind !== "button" && canBindPosterField(field.kind, String(layer.type))) result.add(field.id);
    if (Array.isArray(layer.objects)) findInlineFields(layer.objects as SerializedObject[], fields, result);
  }
}

export function PosterPage({
  frameRef, page, layoutPage, width, height, alt, fields, entries, photos, disabled, onEntry, onPhoto, onLayoutError, onNavigate, canNavigate, cardChoiceIds, bare = false, responsive = false,
}: {
  frameRef?: RefObject<HTMLDivElement | null>;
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
  cardChoiceIds?: ReadonlySet<string>;
}) {
  const ownFrame = useRef<HTMLDivElement>(null);
  const pageRef = frameRef ?? ownFrame;
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const canvas = useMemo(() => responsive && bounds.width && bounds.height
    ? createPosterLayout(width, height, bounds.width, bounds.height)
    : null, [responsive, width, height, bounds]);
  const displayPage = useMemo(() => canvas ? canvas.reflow(page) : page, [canvas, page]);
  const controlPage = useMemo(() => canvas ? canvas.reflow(layoutPage) : layoutPage, [canvas, layoutPage]);
  const displayWidth = canvas?.width ?? width;
  const displayHeight = canvas?.height ?? height;
  const scale = bounds.width / displayWidth;
  type Action = { label: string; target: string; validate: boolean; gate?: string[]; style: CSSProperties; skin?: { color: string; ink: string; height: number } };
  const [controls, setControls] = useState<{ page: PageData; actions: Action[]; placements: Placement[]; sentences: SentencePlacement[] } | null>(null);
  const actions = controls?.page === controlPage ? controls.actions : [];
  const placements = controls?.page === controlPage ? controls.placements : [];
  const sentences = controls?.page === controlPage ? controls.sentences : [];

  useEffect(() => {
    const element = pageRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds((previous) => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [pageRef]);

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
      const sentences: SentencePlacement[] = [];
      function visit(object: (typeof objects)[number], visible: boolean) {
        if (!visible || !object.visible) return;
        const frame = { type: object.type, posterFieldId: object.posterFieldId,
          objects: object instanceof Group ? object.getObjects().map((child) => ({ type: child.type, name: child.name, fill: child.fill })) : undefined };
        const button = object.posterFieldId ? boundPosterButton(frame, fields) : undefined;
        const target = button?.target ?? object.clickTarget;
        if (typeof target === "string" && target) {
          const [a, b, c, d, x, y] = object.calcTransformMatrix();
          const { width: w, height: h } = posterFrameSize(object.width, object.height);
          buttons.push({ target, validate: button?.validate ?? Boolean(object.checkInputs), gate: Array.isArray(object.posterGate) ? object.posterGate.filter(id => typeof id === "string") : undefined,
            label: button?.caption || (object instanceof FabricText && object.text) || object.name || "رفتن به صفحه",
            style: { width: w, height: h, transform: `matrix(${a},${b},${c},${d},${x-(a*w+c*h)/2},${y-(b*w+d*h)/2})` },
            ...(button && usesPosterButtonSkin(frame) ? { skin: { color: button.color, ink: button.ink, height: h } } : {}) });
          return;
        }
        if (object instanceof FabricText && object.posterTextInput) {
          const fake = { type: object.type, text: object.text, posterTextInput: object.posterTextInput, posterTextBindings: object.posterTextBindings };
          const variables = posterSentenceInputFields(fake, fields);
          if (variables.length) {
            const [a, b, c, d, x, y] = object.calcTransformMatrix();
            const { width: w, height: h } = posterFrameSize(object.width, object.height);
            sentences.push({ parts: posterSentenceParts(object.text, object.posterTextBindings ?? []),
              fieldIds: variables.map(variable => variable.id), width: w, height: h,
              direction: object.direction === "rtl" ? "rtl" : "ltr",
              style: { color: typeof object.fill === "string" ? object.fill : undefined,
                fontFamily: object.fontFamily, fontSize: object.fontSize, fontWeight: object.fontWeight,
                fontStyle: object.fontStyle, lineHeight: object.lineHeight * 1.13,
                letterSpacing: object.charSpacing * object.fontSize / 1000,
                textAlign: object.textAlign.startsWith("justify") ? "justify" : object.textAlign as CSSProperties["textAlign"],
                opacity: object.getObjectOpacity(), whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
              transform: "matrix(" + [a,b,c,d,x-(a*w+c*h)/2,y-(b*w+d*h)/2].join(",") + ")" });
            return;
          }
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
          next.push({ field, theme: object.posterChoiceTheme, readOnly: Boolean(object.showValue), width: w, height: h, style, axisScaleX: Math.hypot(a, b), axisScaleY: Math.hypot(c, d), transform: `matrix(${a},${b},${c},${d},${x - (a * w + c * h) / 2},${y - (b * w + d * h) / 2})` });
        }
        if (object instanceof Group) object.getObjects().forEach((child) => visit(child, object.visible));
      }
      try {
        if (cancelled) return;
        objects.forEach((object) => visit(object, true));
        const expected = new Set<string>();
        findInlineFields(controlPage.objects, fields, expected);
        if ([...expected].some((id) => !next.some(({ field }) => field.id === id) && !sentences.some(sentence => sentence.fieldIds.includes(id)))) onLayoutError();
        setControls({ page: controlPage, actions: buttons, placements: next, sentences });
      } finally {
        objects.forEach((object) => object.dispose());
      }
    }
    void placeFields().catch(() => { if (!cancelled) onLayoutError(); });
    return () => { cancelled = true; };
  }, [canvas, responsive, controlPage, fields, onLayoutError]);

  return (
    <div ref={pageRef} data-poster-controls-ready={bare && scale > 0 && controls?.page === controlPage ? "" : undefined}
      className={bare ? "poster-frame relative isolate overflow-hidden" : "relative isolate overflow-hidden rounded-lg bg-white shadow-panel ring-1 ring-ink-100"}
      style={bare ? { aspectRatio: `${width} / ${height}` } : undefined}>
      {(!responsive || canvas) && <DesignPreview className={bare ? "poster-art" : undefined} page={displayPage} width={displayWidth} height={displayHeight} alt={alt} maxSize={1600} />}
      {scale > 0 && (
        <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: displayWidth, height: displayHeight, transform: `scale(${scale})` }}>
          {sentences.map((sentence, index) => {
            const directTyping = !disabled && sentence.fieldIds.length === 1 && sentence.parts.some(part => part.text === "…" && part.fieldId === sentence.fieldIds[0]) &&
              fields.get(sentence.fieldIds[0])?.kind !== "choice";
            return <div key={"sentence-" + index} data-poster-sentence-input=""
            dir={sentence.direction} className={"absolute left-0 top-0 origin-top-left" + (directTyping ? " pointer-events-auto cursor-text" : "")}
            style={{ ...sentence.style, width: sentence.width, minHeight: sentence.height, transform: sentence.transform }}
            onClick={directTyping ? event => {
              if (event.target instanceof HTMLInputElement) return;
              const input = event.currentTarget.querySelector<HTMLInputElement>("[data-poster-inline-typing] input");
              if (!input || input.disabled) return;
              input.focus({preventScroll:true});
              const end=input.value.length;
              input.setSelectionRange(end,end);
            } : undefined}>
            {sentence.parts.map((part, partIndex) => {
              const field = part.fieldId && sentence.fieldIds.includes(part.fieldId) ? fields.get(part.fieldId) : undefined;
              if (!field) return <span key={partIndex}>{part.fieldId ? "…" : part.text}</span>;
              const value = entries[field.id] ?? "";
              if (field.kind === "choice") return <select key={partIndex} aria-label={field.label} aria-required={field.required} disabled={disabled} dir={sentence.direction}
                value={value} onChange={event => onEntry(field, event.target.value)}
                className="pointer-events-auto inline-block max-w-full cursor-pointer border-0 border-b-2 border-current bg-transparent px-1 align-baseline text-inherit focus:outline-none focus:border-brand-700 focus:bg-brand-50/40"
                style={{ font: "inherit", color: "inherit", letterSpacing: "inherit", textAlign: "center", width: `${Math.min(24, Math.max(4, [...value].length + 3))}ch`, maxWidth:"100%" }}>
                <option value="" disabled={field.required}>…</option>
                {field.options.map(option => <option key={option} value={option} style={{ color: "#1f2937" }}>{option}</option>)}
              </select>;
              if(part.text==="…") return <span key={partIndex} data-poster-inline-typing="" className="poster-inline-blank relative inline-block max-w-full align-baseline">
                <input type="text" aria-label={field.label} aria-required={field.required} dir="auto" autoComplete="off"
                  inputMode={field.textFormat === "digits" || field.kind === "nationalId" || field.kind === "mobile" ? "numeric" : undefined}
                  disabled={disabled} maxLength={200} value={value} placeholder="…" size={Math.min(28,Math.max(2,[...value].length+1))}
                  className="pointer-events-auto inline-block max-w-full cursor-text border-0 bg-transparent text-inherit placeholder:text-current focus:outline-none"
                  style={{font:"inherit",letterSpacing:"inherit",textAlign:"center",caretColor:"currentColor",fieldSizing:"content",minWidth:"2ch",maxWidth:"100%",paddingInline:".12em"} as CSSProperties}
                  onChange={event=>onEntry(field,event.target.value)}/>
                {!value&&!disabled&&<span aria-hidden="true" className="poster-blank-caret" />}
              </span>;
              return <input key={partIndex} type="text" aria-label={field.label} aria-required={field.required} dir="auto"
                inputMode={field.textFormat === "digits" || field.kind === "nationalId" || field.kind === "mobile" ? "numeric" : undefined}
                disabled={disabled} maxLength={200} value={value}
                placeholder="…" size={Math.min(28, Math.max(5, [...value].length + 1))}
                className="pointer-events-auto inline-block min-w-[4ch] max-w-full border-0 border-b-2 border-current bg-transparent px-1 align-baseline text-inherit placeholder:text-current focus:outline-none focus:border-brand-700 focus:bg-brand-50/40"
                style={{ font: "inherit", letterSpacing: "inherit", textAlign: "center", caretColor: "currentColor", fieldSizing: "content", minWidth: "5ch", maxWidth: "100%" } as CSSProperties}
                onChange={event => onEntry(field, event.target.value)} />;
            })}
          </div>})}
          {placements.map(({ field, theme, readOnly, width, height, transform, style, axisScaleX, axisScaleY }, index) => {
            const common = "block w-full border-0 bg-transparent outline-none";
            const choiceX = Math.max(0.001, scale * axisScaleX);
            const choiceY = Math.max(0.001, scale * axisScaleY);
            const cards = controlPage.flowRole && field.choiceView ? choiceCardLayout(width, height, field.options) : null;
            // The native menu uses CSS dimensions and font size, not the canvas scale.
            // Counter-scale the select itself to keep its visual box attached to the frame.
            const choiceStyle: CSSProperties = {
              ...style,
              position: "absolute",
              left: 0,
              top: 0,
              width: width * choiceX,
              height: height * choiceY,
              fontSize: Math.min(20, Math.max(13, Number(style.fontSize) * choiceY)),
              transform: "scale(" + 1 / choiceX + ", " + 1 / choiceY + ")",
              transformOrigin: "top left",
            };
            if (readOnly && field.kind === "photo") {
              if (!photos[field.id]) return null;
              return <div key={index} className="absolute left-0 top-0 origin-top-left overflow-hidden" style={{ width, height, transform, ...style }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- local audience image */}
                <img src={photos[field.id].url} alt={field.label} className="h-full w-full object-contain" />
              </div>;
            }
            return (
              <div key={index} className={"pointer-events-auto absolute left-0 top-0 origin-top-left " + (theme === "dark" ? "" : "outline outline-2 outline-brand-500 focus-within:outline-4")}
                style={{ width, minHeight: height, transform }}>
                {field.kind === "photo" ? (
                  <label className={"relative grid w-full cursor-pointer place-items-center overflow-hidden text-ink-900" + (photos[field.id] ? "" : " bg-white/70")}
                    style={{ height, ...style }}>
                    {photos[field.id] ? (
                      // User-selected local file, previewed before the canvas is exported.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photos[field.id].url} alt="" className="absolute inset-0 h-full w-full object-contain" />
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
                ) : field.kind === "choice" && (field.choiceView || cardChoiceIds?.has(field.id)) ? (
                  <div role={field.choiceView === "checkboxes" ? "group" : "radiogroup"} aria-label={field.label}
                    aria-required={field.choiceView === "checkboxes" ? undefined : field.required} dir="rtl"
                    className="poster-choice-cards grid gap-3" style={cards ? { padding: cards.padding, height, gridTemplateColumns: "repeat(" + cards.columns + ", minmax(0, 1fr))", gridTemplateRows: "repeat(" + cards.rows + ", minmax(0, 1fr))", gap: cards.gap, fontSize: cards.fontSize, lineHeight: 1.10 } : {padding: height * .014, height, gridTemplateRows: "repeat(" + field.options.length + ", minmax(0, 1fr))", rowGap: height * .027, fontSize: Math.min(20 / choiceY, Math.max(14 / choiceY, height * .071), field.options.some(option => option.length > 24) ? Math.max(11 / choiceY, (height * (0.972 - 0.027 * (field.options.length - 1)) / field.options.length - 6 / choiceY) / 2.3) : Infinity), lineHeight: 1.15}}>
                    {field.options.map((option) => {
                      const multiple = field.choiceView === "checkboxes";
                      const selected = multiple ? checkboxChoices(entries[field.id] ?? "") ?? [] : [];
                      const checked = multiple ? selected.includes(option) : entries[field.id] === option;
                      return <label key={option} className={"relative flex min-h-0 min-w-0 items-center justify-between gap-2 rounded-xl border-2 px-4 font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600 " +
                        (theme === "dark" ? (checked ? "border-[#EBC78A] bg-[#33584E] text-[#FFF7DA]" : "border-[#35594F] bg-[#21443C] text-[#FFF7DA]") : (checked ? "border-brand-700 bg-brand-100 text-ink-900" : "border-brand-200 bg-white text-ink-900"))} style={cards ? {paddingInline: cards.innerPadding, gap: cards.innerPadding, borderRadius: cards.radius, borderWidth: cards.borderWidth, overflow: "hidden"} : undefined}>
                        <span className="min-w-0 break-words" style={cards ? {overflowWrap: "anywhere", textAlign:"right"} : undefined}>{option}</span>
                        <input type={multiple ? "checkbox" : "radio"} name={field.id} aria-label={option} className="absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none opacity-0" checked={checked} disabled={disabled}
                          onChange={() => onEntry(field, multiple ? JSON.stringify(checked ? selected.filter(value => value !== option) : [...selected, option]) : option)} />
                        <span aria-hidden="true" className={"pointer-events-none flex shrink-0 items-center justify-center " + (multiple ? "rounded-sm " : "rounded-full ") + (theme === "dark" ? (checked ? "bg-[#EBC78A] text-[#15352D]" : "border-2 border-[#A7BBA9]") : checked ? "bg-brand-700 text-white" : "border-2 border-brand-500")}
                          style={cards ? {width: cards.indicatorSize, height: cards.indicatorSize, borderWidth: checked ? 0 : cards.borderWidth} : {width: "1.25em", height: "1.25em"}}>{checked ? "✓" : ""}</span>
                      </label>;
                    })}
                  </div>
                ) : field.kind === "choice" ? (
                  <select className={common} style={choiceStyle} dir="auto" aria-label={field.label}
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
            disabled={disabled || !canNavigate?.(action.target) || Boolean(action.gate?.some(id => !fields.get(id)?.options.includes(entries[id] ?? "")))}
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
