"use client";

import { ChevronLeft, ChevronRight, Eye, EyeOff, GripVertical, History, Image as ImageIcon, Lock, Trash2, Unlock, Upload as UploadIcon, Wallpaper } from "lucide-react";
import { categoryLabel, hasPersianText, PERSIAN_FONT, normalizeSearch } from "@/lib/i18n";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { FONTS } from "@/lib/design/fonts";
import { rect, text as textBuilder } from "@/lib/design/builders";
import type { BrandKit } from "@/lib/server/brand-kit";
import { EDUCATIONAL_CATEGORIES, EDUCATIONAL_SIZE, EDUCATIONAL_TEMPLATES, isEducationalQuestion, type EducationCategory } from "@/lib/design/educational-templates";
import type { DesignDoc } from "@/lib/design/types";
import { isGuidedEvent, stageForEducation, GUIDED_STAGE_LABELS } from "@/lib/design/guided-event";
import { COUNTER_TEMPLATES, COUNTER_TEMPLATE_SIZE, counterTemplateObjects, counterTemplatePreview, type CounterTemplateId } from "@/lib/design/counter-templates";
import { DesignPreview } from "@/components/design-preview";
import { Button } from "@/components/ui/button";
import { Input, Spinner } from "@/components/ui/input";
import { ColorPicker } from "./color-picker";
import { useEditor } from "./editor-context";
import { ELEMENT_CATEGORIES, FONT_COMBOS, GRADIENTS, TEXT_PRESETS, type ElementCategory } from "./elements";
import { backgroundCss } from "./fabric-setup";
import { IconLibrary } from "./icon-library";
import { ACCEPTED_IMAGE_TYPES, onUploaded, uploadImage, type Upload } from "./uploads";

export const DRAG_MIME = "application/x-lumio-element";

export type DragPayload = { kind: ElementCategory | "text"; id: string } | { kind: "image"; url: string; name: string };

function setDrag(e: React.DragEvent, payload: DragPayload) {
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = "copy";
}

function PanelHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-500 first:mt-0">{children}</h3>;
}

export function BrandKitPanel() {
  const { engine, state, notify } = useEditor();
  const [kit, setKit] = useState<BrandKit | null>(null);
  const [newColor, setNewColor] = useState("#7d2ae8");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let alive = true;
    api<{ brandKit: BrandKit }>("/api/brand-kit").then(({ brandKit }) => { if (alive) setKit(brandKit); }).catch((error: Error) => notify(error.message, "error"));
    return () => { alive = false; };
  }, [notify]);
  if (!kit) return <Spinner size={22} />;
  const save = async () => {
    setSaving(true);
    try {
      const { brandKit } = await api<{ brandKit: BrandKit }>("/api/brand-kit", { method: "PUT", json: { colors: kit.colors, fontFamily: kit.fontFamily, logoUploadId: kit.logoUploadId } });
      setKit(brandKit);
      notify("هویت بصری برند ذخیره شد");
    } catch (error) {
      notify(error instanceof Error ? error.message : "هویت بصری برند ذخیره نشد", "error");
    } finally {
      setSaving(false);
    }
  };
  return <div className="space-y-4 text-sm text-ink-700">
    <p className="text-xs text-ink-500">رنگ‌ها، فونت و نشان برند را برای طرح‌های بعدی ذخیره کن.</p>
    <PanelHeading>رنگ‌ها</PanelHeading>
    <div className="flex flex-wrap gap-2">{kit.colors.map((color) => <button key={color} type="button" title={`Apply ${color}`} aria-label={`Apply ${color}`} onClick={() => state.selection ? engine.updateSelection({ fill: color }) : engine.setBackground(color)} className="h-9 w-9 rounded-lg border border-ink-200" style={{ backgroundColor: color }} />)}</div>
    <div className="flex gap-2"><input type="color" aria-label="رنگ جدید برند" value={newColor} onChange={(event) => setNewColor(event.target.value)} /><button type="button" disabled={kit.colors.length >= 12 || kit.colors.includes(newColor)} onClick={() => setKit({ ...kit, colors: [...kit.colors, newColor] })} className="rounded-lg bg-ink-100 px-3 py-1.5 disabled:opacity-50">افزودن رنگ</button></div>
    {kit.colors.length > 0 && <button type="button" onClick={() => setKit({ ...kit, colors: kit.colors.slice(0, -1) })} className="text-xs text-ink-500 underline">حذف آخرین رنگ</button>}
    <PanelHeading>فونت</PanelHeading>
    <select aria-label="فونت برند" value={kit.fontFamily} onChange={(event) => setKit({ ...kit, fontFamily: event.target.value as BrandKit["fontFamily"] })} className="w-full rounded-lg border border-ink-200 bg-white p-2">{FONTS.map((font) => <option key={font.family} value={font.family}>{font.family}</option>)}</select>
    <button type="button" disabled={!state.selection?.text} onClick={() => void engine.updateText({ fontFamily: kit.fontFamily })} className="rounded-lg bg-ink-100 px-3 py-1.5 text-xs disabled:opacity-50">اعمال روی متن انتخاب‌شده</button>
    <PanelHeading>نشان</PanelHeading>
    {kit.logoUrl && <button type="button" onClick={() => void engine.addImage(kit.logoUrl!, "نشان برند")} className="block rounded-lg border border-ink-200 p-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- authenticated upload served by the API */}
      <img src={kit.logoUrl} alt="نشان برند" className="max-h-24 max-w-full" />
    </button>}
    <input type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} aria-label="بارگذاری نشان برند" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; try { const upload = await uploadImage(file); setKit((current) => current && { ...current, logoUploadId: upload.id, logoUrl: upload.url }); } catch (error) { notify(error instanceof Error ? error.message : "نشان بارگذاری نشد", "error"); } }} className="block w-full text-xs" />
    {kit.logoUploadId && <button type="button" onClick={() => setKit({ ...kit, logoUploadId: null, logoUrl: null })} className="text-xs text-ink-500 underline">حذف نشان</button>}
    <Button type="button" onClick={() => void save()} disabled={saving} className="w-full">{saving ? "در حال ذخیره…" : "ذخیرهٔ هویت بصری"}</Button>
  </div>;
}

type AiLayout = { headline: string; subtitle: string; background: string; foreground: string; accent: string; layout: "centered" | "split" };

export function AiPanel() {
  const { engine, state, notify } = useEditor();
  const [prompt, setPrompt] = useState("");
  const [layout, setLayout] = useState<AiLayout | null>(null);
  const [busy, setBusy] = useState<"layout" | "image" | null>(null);

  async function generateLayout() {
    setBusy("layout");
    try {
      const result = await api<{ layout: AiLayout }>("/api/ai/layout", { method: "POST", json: { prompt } });
      setLayout(result.layout);
    } catch (error) {
      notify(error instanceof Error ? error.message : "چیدمان ساخته نشد", "error");
    } finally { setBusy(null); }
  }

  async function generateImage() {
    setBusy("image");
    try {
      const { upload } = await api<{ upload: Upload }>("/api/ai/image", { method: "POST", json: { prompt } });
      await engine.addImage(upload.url, "AI generated image");
      notify("تصویر به طرح اضافه شد");
    } catch (error) {
      notify(error instanceof Error ? error.message : "تصویر ساخته نشد", "error");
    } finally { setBusy(null); }
  }

  async function applyLayout() {
    if (!layout) return;
    const w = state.width;
    const h = state.height;
    engine.setBackground(layout.background);
    const objects = layout.layout === "split" ? [rect(w * 0.55, 0, w * 0.45, h, layout.accent)] : [];
    objects.push(textBuilder(w * 0.08, h * 0.22, w * 0.48, layout.headline, { fontSize: Math.max(24, Math.round(w * 0.065)), fontFamily: hasPersianText(layout.headline) ? PERSIAN_FONT : "Poppins", fontWeight: "bold", fill: layout.foreground, align: layout.layout === "centered" ? "center" : undefined }));
    objects.push(textBuilder(w * 0.08, h * 0.53, w * 0.48, layout.subtitle, { fontSize: Math.max(16, Math.round(w * 0.028)), fontFamily: hasPersianText(layout.subtitle) ? PERSIAN_FONT : "Inter", fill: layout.foreground, align: layout.layout === "centered" ? "center" : undefined }));
    if (layout.layout === "centered") {
      objects[0].left = w * 0.1;
      objects[0].width = w * 0.8;
      objects[1].left = w * 0.18;
      objects[1].width = w * 0.64;
    }
    await engine.addSerialized(objects);
    notify("چیدمان اضافه شد. می‌توانی هر عنصر را روی بوم ویرایش کنی.");
  }

  return <div className="space-y-4 text-sm text-ink-700">
    <p className="text-xs text-ink-500">ایدهٔ طرح را توضیح بده تا متن، چیدمان یا تصویر بسازی. این ابزار به کلید OpenAI روی سرور نیاز دارد.</p>
    <label className="block text-xs font-semibold">شرح طرح<textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={500} rows={4} placeholder="پوستر افتتاح یک کافه با تیتر درشت و رنگ‌های گرم" className="mt-2 w-full rounded-lg border border-ink-200 p-3 text-sm" /></label>
    <div className="grid grid-cols-2 gap-2"><Button type="button" disabled={busy !== null || prompt.trim().length < 5} onClick={() => void generateLayout()}>{busy === "layout" ? "در حال ساخت…" : "پیشنهاد چیدمان"}</Button><Button type="button" variant="secondary" disabled={busy !== null || prompt.trim().length < 5} onClick={() => void generateImage()}>{busy === "image" ? "در حال ساخت…" : "ساخت تصویر"}</Button></div>
    {layout && <div className="space-y-3 rounded-lg border border-ink-200 p-3"><p className="font-semibold">{layout.headline}</p><p className="text-xs">{layout.subtitle}</p><div className="flex gap-2" aria-label="رنگ‌های پیشنهادی">{[layout.background, layout.foreground, layout.accent].map((color) => <span key={color} title={color} className="h-8 w-8 rounded-full border border-ink-200" style={{ backgroundColor: color }} />)}</div><p className="text-xs capitalize text-ink-500">{layout.layout === "centered" ? "چیدمان وسط‌چین" : "چیدمان دو بخشی"}</p><Button type="button" onClick={() => void applyLayout()}>افزودن چیدمان به بوم</Button></div>}
  </div>;
}

function compactTagStyle(selected: boolean) {
  return "min-h-6 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs leading-4 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 " +
    (selected ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200");
}

export function TemplatesPanel({onApplied}: {onApplied?:()=>void} = {}) {
  const { engine, state, notify } = useEditor();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<EducationCategory | "questions" | "counter" | null>(null);
  const [adding, setAdding] = useState<EducationCategory | CounterTemplateId | null>(null);
  const guidedRole = isGuidedEvent(state.pages.map(page => page.data)) ? state.pages[state.activePage]?.data.flowRole : undefined;
  useEffect(() => { if (guidedRole) setCat(null); }, [guidedRole]);
  const categoriesId = useId();
  const categoriesTrack = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const updateCategoryEdges = useCallback(() => {
    const track = categoriesTrack.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    // In RTL, the start is 0 and scrolling forward goes negative.
    const position = Math.max(0, -track.scrollLeft);
    const previous = position > 1;
    const next = position < max - 1;
    setEdges((current) => current.previous === previous && current.next === next ? current : { previous, next });
  }, []);
  useLayoutEffect(() => {
    const track = categoriesTrack.current;
    if (!track) return;
    updateCategoryEdges();
    const observer = new ResizeObserver(updateCategoryEdges);
    observer.observe(track);
    if (track.firstElementChild) observer.observe(track.firstElementChild);
    return () => observer.disconnect();
  }, [updateCategoryEdges]);
  const scrollCategories = (direction: 1 | -1) => {
    const track = categoriesTrack.current;
    if (!track) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: -direction * Math.max(88, track.clientWidth - 48), behavior: reduceMotion ? "instant" : "smooth" });
  };
  const query = normalizeSearch(q);
  const counters = useMemo(() => COUNTER_TEMPLATES.filter(t => (!cat || cat === "counter") && (!query || normalizeSearch(t.name + " " + t.hint + " شمارنده آمار").includes(query))).map(template => ({ template, preview: counterTemplatePreview(template) })), [cat, query]);
  const list = EDUCATIONAL_TEMPLATES.filter(t => t.id !== "inline-blank-choice" && (!guidedRole || stageForEducation(t.id) === guidedRole) && (!cat || t.id === cat || cat === "questions" && isEducationalQuestion(t.id) || cat === "blank" && ["blank-choice","inline-blank-choice","inline-blank-text","two-blanks"].includes(t.id)) &&
    (!query || normalizeSearch(t.name + " " + t.hint + " " + EDUCATIONAL_CATEGORIES.find(c => c.id === t.id)?.label).includes(query)));
  return (
    <div dir="rtl">
      <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder="جست‌وجوی قالب‌ها" aria-label="جست‌وجوی قالب‌ها" />
      <div className="relative mt-3 min-w-0">
        <div ref={categoriesTrack} id={categoriesId} role="group" aria-label="دسته‌بندی قالب‌های آموزشی"
          onScroll={updateCategoryEdges}
          className="overflow-x-auto overscroll-x-contain px-0.5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max flex-nowrap gap-2">
            {[
              { id: null, label: "همه" },
              { id: "counter" as const, label: "شمارنده" },
              ...EDUCATIONAL_CATEGORIES.slice(0, 3),
              { id: "questions" as const, label: "سؤال‌ها" },
              ...EDUCATIONAL_CATEGORIES.slice(3, 5),
            ].filter(({ id }) => !guidedRole || id === null || id === "counter" || (id === "questions" ? guidedRole === "content" : stageForEducation(id) === guidedRole)).map(({ id, label }) => (
              <button key={id ?? "all"} type="button" aria-pressed={cat === id} onClick={() => setCat(id)}
                className={`inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm leading-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 ${cat === id ? "border-brand-300 bg-brand-100 font-semibold text-brand-800" : "border-brand-200 bg-white text-ink-900 hover:bg-brand-50"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {edges.previous && (
          <div className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-linear-to-l from-white from-60% to-transparent">
            <button type="button" aria-label="دسته‌های قبلی قالب‌ها" aria-controls={categoriesId} onClick={() => scrollCategories(-1)}
              className="pointer-events-auto grid size-8 place-items-center rounded-full text-ink-900 hover:bg-brand-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
              <ChevronRight size={24} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        )}
        {edges.next && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-start bg-linear-to-r from-white from-60% to-transparent">
            <button type="button" aria-label="دسته‌های بعدی قالب‌ها" aria-controls={categoriesId} onClick={() => scrollCategories(1)}
              className="pointer-events-auto grid size-8 place-items-center rounded-full text-ink-900 hover:bg-brand-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
              <ChevronLeft size={24} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {guidedRole && <p className="mt-3 rounded-lg bg-brand-50 p-2 text-xs text-brand-800">قالب‌های {GUIDED_STAGE_LABELS[guidedRole]} · انتخاب قالب، صفحهٔ فعلی را جایگزین می‌کند (قابل بازگشت).</p>}
      {!guidedRole && <p className="mt-3 text-xs leading-relaxed text-ink-500">روی یک قالب بزن تا به پوستر اضافه شود. متن‌ها، دکمه‌ها و فیلدها قابل‌ویرایش‌اند.</p>}
      {cat === "counter" && <p className="mt-2 rounded-lg bg-brand-50 p-2 text-xs leading-relaxed text-ink-700">با انتخاب هر قالب، شمارنده روی همین صفحه قرار می‌گیرد. عدد از آمار واقعی همین رویداد خوانده می‌شود و رنگ، متن و اندازه قابل ویرایش‌اند.</p>}
      <ul className="mt-3 grid grid-cols-2 gap-2.5">
        {counters.map(({ template, preview }) => (
          <li key={template.id} className="min-w-0">
            <button type="button" aria-label={"افزودن قالب " + template.name} disabled={adding !== null} aria-busy={adding === template.id}
              className="group block h-full w-full rounded-xl border border-ink-200 bg-white p-2 text-start hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-70"
              onClick={async () => {
                setAdding(template.id);
                try {
                  await engine.addSerialized(counterTemplateObjects(template, state.width, state.height));
                  onApplied?.();
                  notify("قالب «" + template.name + "» به همین صفحه اضافه شد.");
                } catch (error) {
                  notify(error instanceof Error ? error.message : "افزودن شمارنده ناموفق بود.", "error");
                } finally { setAdding(null); }
              }}>
              <DesignPreview page={preview} width={COUNTER_TEMPLATE_SIZE.width} height={COUNTER_TEMPLATE_SIZE.height} alt="" className="rounded-lg" />
              <span className="mt-2 block text-xs font-semibold text-ink-900">{template.name}</span>
              <span className="mt-1 block text-[11px] leading-relaxed text-ink-600">{template.hint}</span>
            </button>
          </li>
        ))}
        {list.map(t => (
          <li key={t.id} className="min-w-0">
            <button type="button" aria-label={(guidedRole ? "انتخاب قالب " : "افزودن قالب ") + t.name} disabled={adding !== null} aria-busy={adding === t.id}
              className="group block h-full w-full rounded-xl border border-ink-200 bg-white p-2 text-start hover:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-70"
              onClick={async () => {
                setAdding(t.id);
                try {
                  await engine.applyTemplatePages([t.page], EDUCATIONAL_SIZE, t.fields);
                  onApplied?.();
                  notify("قالب «" + t.name + "» " + (guidedRole ? "روی صفحه اعمال شد." : "اضافه شد."));
                } catch (error) {
                  notify(error instanceof Error ? error.message : "قالب اضافه نشد.", "error");
                } finally { setAdding(null); }
              }}>
              <DesignPreview page={t.page} width={EDUCATIONAL_SIZE.width} height={EDUCATIONAL_SIZE.height} alt="" className="rounded-lg" />
              <span className="mt-2 block text-xs font-semibold text-ink-900">{t.name}</span>
              <span className="mt-1 block text-[11px] leading-relaxed text-ink-600">{t.hint}</span>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && counters.length === 0 && <p className="mt-6 text-center text-sm text-ink-500">قالبی پیدا نشد.</p>}
    </div>
  );
}

export function ElementsPanel({compact=false,ribbon=false,gallery=false,initialCategory="shape"}:{compact?:boolean;ribbon?:boolean;gallery?:boolean;initialCategory?:ElementCategory}={}) {
  const { engine, state, notify } = useEditor();
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const [category, setCategory] = useState<ElementCategory>(initialCategory);
  const [q, setQ] = useState("");
  const query = normalizeSearch(q);

  return (
    <div dir="rtl">
      <div className={ribbon?"flex min-w-0 items-center gap-2":""}><div role="tablist" aria-label="دسته‌بندی عناصر" className={`${ribbon?"shrink-0":compact?"mb-1.5":"mb-3"} flex flex-wrap gap-1.5`}>
        {ELEMENT_CATEGORIES.map(({ id: kind, label }, index) => (
          <button
            key={kind}
            ref={(el) => { tabs.current[index] = el; }}
            type="button"
            role="tab"
            id={`${id}-tab-${kind}`}
            aria-controls={`${id}-panel-${kind}`}
            aria-selected={category === kind}
            tabIndex={category === kind ? 0 : -1}
            onClick={() => setCategory(kind)}
            onKeyDown={(e) => {
              const count = ELEMENT_CATEGORIES.length;
              let next: number;
              if (e.key === "ArrowLeft") next = (index + 1) % count;
              else if (e.key === "ArrowRight") next = (index + count - 1) % count;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = count - 1;
              else return;
              e.preventDefault();
              setCategory(ELEMENT_CATEGORIES[next].id);
              tabs.current[next]?.focus();
            }}
            className={compactTagStyle(category === kind)}
          >
            {label}
          </button>
        ))}
      </div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی عناصر" aria-label="جست‌وجوی عناصر" className={ribbon?"h-7 min-w-0 text-xs":undefined} /></div>
      {ELEMENT_CATEGORIES.map(({ id: kind, items }) => {
        const matches = items.filter((item) => normalizeSearch(item.label).includes(query) || item.id.includes(query));
        return (
          <div
            key={kind}
            role="tabpanel"
            id={`${id}-panel-${kind}`}
            aria-labelledby={`${id}-tab-${kind}`}
            hidden={category !== kind}
            className={ribbon?"mt-1":compact?"mt-1.5":"mt-3"}
          >
            {kind === "icon" ? (category === kind && <IconLibrary compact={compact} query={query} onDrag={(event, id) => setDrag(event, { kind, id })} />) : matches.length ? (
              <div className={gallery?"grid grid-cols-6 gap-1":ribbon?"flex gap-1 overflow-x-auto pb-0.5":compact?"grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5":"grid grid-cols-4 gap-2"}>
                {matches.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    draggable
                    onDragStart={(e) => setDrag(e, { kind, id: item.id })}
                    onClick={() => void engine.addSerialized([{...item.build(state.width, state.height),elementKind:kind}]).catch(() => notify("عنصر اضافه نشد", "error"))}
                    className={`flex aspect-square items-center justify-center rounded-lg bg-ink-50 hover:bg-ink-100 ${gallery?"h-9 w-9 p-1.5":ribbon?"h-9 w-9 shrink-0 p-1.5":compact?"max-h-16 p-2":"p-3"}`}
                    aria-label={`افزودن ${item.label}`}
                    title={item.label}
                  >
                    <svg viewBox="0 0 100 100" className={`h-full w-full ${kind === "line" ? "fill-none stroke-ink-700" : "fill-ink-700"}`} aria-hidden="true">
                      <path d={item.preview} fillRule="evenodd" strokeWidth="6" strokeLinecap="round" strokeDasharray={item.id === "dashed" ? "14 10" : undefined} />
                    </svg>
                  </button>
                ))}
              </div>
            ) : <p className="py-4 text-center text-sm text-ink-500">عنصری پیدا نشد.</p>}
          </div>
        );
      })}
    </div>
  );
}

export function TextPanel({compact=false}:{compact?:boolean}={}) {
  const { engine, state } = useEditor();
  return (
    <div>
      <div className={compact?"grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-1.5":"space-y-2"}>
        {TEXT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            draggable
            onDragStart={(e) => setDrag(e, { kind: "text", id: p.id })}
            onClick={() => engine.addSerialized([p.build(state.width, state.height)])}
            className={`block w-full rounded-lg bg-ink-50 ${compact?"px-2 py-1.5 text-sm!":"px-4 py-3"} text-start text-ink-900 hover:bg-ink-100 ${p.className}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <PanelHeading>ترکیب فونت‌ها</PanelHeading>
      <div className={compact?"grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-1.5":"grid grid-cols-2 gap-2"}>
        {FONT_COMBOS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => engine.addSerialized(c.build(state.width, state.height))}
            className={`rounded-lg bg-ink-50 px-3 text-center hover:bg-ink-100 ${compact?"py-1.5":"py-4"}`}
            title={c.label}
          >
            <span className="block truncate text-xl font-bold" style={{ fontFamily: `"${c.heading}"` }}>
              ایدهٔ اصلی
            </span>
            <span className="block truncate text-xs text-ink-500" style={{ fontFamily: `"${c.body}"` }}>
              متن تکمیلی
            </span>
          </button>
        ))}
      </div>
      <PanelHeading>فونت‌ها</PanelHeading>
      <ul className="space-y-1 text-sm text-ink-700">
        {FONTS.map((f) => (
          <li key={f.family} className="flex justify-between rounded px-2 py-1" style={{ fontFamily: `"${f.family}"` }}>
            {f.family}
            <span className="font-sans text-xs text-ink-400">{categoryLabel(f.category)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function useEditorUploads() {
  const { notify } = useEditor();
  const [uploads, setUploads] = useState<Upload[] | null>(null);

  useEffect(() => {
    let alive = true;
    api<{ uploads: Upload[] }>("/api/uploads")
      .then((d) => alive && setUploads((current) => [...(current ?? []), ...d.uploads.filter((upload) => !current?.some(({ id }) => id === upload.id))]))
      .catch((err: unknown) => {
        if (!alive) return;
        notify(err instanceof Error ? err.message : "فایل‌ها بارگذاری نشدند", "error");
        setUploads((current) => current ?? []);
      });
    const off = onUploaded((u) => setUploads((list) => (!list?.some((x) => x.id === u.id) ? [u, ...(list ?? [])] : list)));
    return () => {
      alive = false;
      off();
    };
  }, [notify]);

  return { uploads, setUploads };
}

export function UploadsPanel({compact=false,replaceSelected=false}:{compact?:boolean;replaceSelected?:boolean}={}) {
  const { engine, notify } = useEditor();
  const { uploads, setUploads } = useEditorUploads();
  const [busy, setBusy] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      setBusy((b) => b + 1);
      try {
        if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
          const { importSvg } = await import("./svg-import");
          await engine.addSerialized(await importSvg(file, engine.size));
          notify("SVG imported as editable layers");
        } else {
          await uploadImage(file);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : "بارگذاری انجام نشد", "error");
      } finally {
        setBusy((b) => b - 1);
      }
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept={[...ACCEPTED_IMAGE_TYPES, "image/svg+xml", ".svg"].join(",")} multiple hidden onChange={(e) => { void handleFiles(e.target.files); e.target.value = ""; }} />
      <Button size={compact?"sm":"md"} className={compact?"":"w-full"} onClick={() => input.current?.click()} disabled={busy > 0}>
        {busy > 0 ? <Spinner /> : <UploadIcon size={16} />} {busy > 0 ? "Uploading…" : "بارگذاری تصاویر"}
      </Button>
      <p className={`${compact?"mt-1":"mt-2"} text-xs text-ink-500`}>تصاویر PNG، JPEG، WebP یا GIF تا ۱۰ مگابایت. فایل سادهٔ SVG تا ۲ مگابایت به شکل‌ها و متن‌های قابل‌ویرایش تبدیل می‌شود. می‌توانی فایل‌ها را روی بوم هم رها کنی.</p>
      {uploads === null ? (
        <div className="mt-6 flex justify-center text-brand-600">
          <Spinner size={22} />
        </div>
      ) : uploads.length === 0 ? (
        <div className={`${compact?"mt-2 flex items-center gap-2":"mt-8 text-center"} text-sm text-ink-500`}>
          <ImageIcon className={`${compact?"":"mx-auto mb-2"} text-ink-300`} size={compact?20:32} />
          هنوز فایلی بارگذاری نشده
        </div>
      ) : (
        <ul className={compact?"mt-2 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-1.5":"mt-4 grid grid-cols-2 gap-2"}>
          {uploads.map((u) => (
            <li key={u.id} className="group relative">
              <button
                type="button"
                draggable
                onDragStart={(e) => setDrag(e, { kind: "image", url: u.url, name: u.name })}
                onClick={() => (replaceSelected?engine.replaceSelectedImage(u.url):engine.addImage(u.url, u.name)).catch(() => notify("تصویر اضافه نشد", "error"))}
                className="block aspect-square w-full overflow-hidden rounded-lg bg-ink-100"
                title={`Add ${u.name}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by the API */}
                <img src={u.url} alt={u.name} className="h-full w-full object-cover" loading="lazy" />
              </button>
              <div className="absolute end-1 top-1 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                <button
                  type="button"
                  title="تنظیم به‌عنوان پس‌زمینه"
                  aria-label={`Set ${u.name} as background`}
                  onClick={() => engine.setBackgroundImage(u.url).catch(() => notify("پس‌زمینه تنظیم نشد", "error"))}
                  className="rounded-md bg-white/90 p-1 text-ink-700 shadow hover:bg-white"
                >
                  <Wallpaper size={14} />
                </button>
                <button
                  type="button"
                  title="حذف فایل"
                  aria-label={`Delete ${u.name}`}
                  onClick={async () => {
                    if (!confirm(`Delete “${u.name}”? Designs using it will show it as missing.`)) return;
                    try {
                      await api(`/api/uploads/${u.id}`, { method: "DELETE" });
                      setUploads((l) => l?.filter((x) => x.id !== u.id) ?? null);
                    } catch (err) {
                      notify(err instanceof Error ? err.message : "حذف انجام نشد", "error");
                    }
                  }}
                  className="rounded-md bg-white/90 p-1 text-danger-600 shadow hover:bg-white"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const BACKGROUND_TABS = [
  { id: "solid", label: "رنگ‌های یکدست" },
  { id: "gradient", label: "طیف رنگی" },
  { id: "image", label: "تصویر پس‌زمینه" },
] as const;

export function BackgroundPanel({compact=false}:{compact?:boolean}={}) {
  const { engine, state } = useEditor();
  const page = state.pages[state.activePage];
  const bg = page?.background ?? "#ffffff";
  const image = page?.data.objects.find((object) => object.pageBackgroundImage === true);
  const imageUrl = typeof image?.src === "string" ? image.src : null;
  const [pickedTab, setPickedTab] = useState<(typeof BACKGROUND_TABS)[number]["id"] | null>(null);
  const tab = pickedTab ?? (imageUrl ? "image" : typeof bg === "string" ? "solid" : "gradient");
  const id = useId();
  return (
    <div dir="rtl">
      <div className={`${compact?"mb-1.5 gap-2":"mb-4 gap-3"} flex items-center`}>
        <span aria-hidden="true" className={`${compact?"h-6 w-6":"h-10 w-10"} shrink-0 rounded-lg bg-cover bg-center ring-1 ring-ink-200`} style={{
          backgroundColor: typeof bg === "string" ? bg : undefined,
          backgroundImage: imageUrl ? `url(${JSON.stringify(imageUrl)})` : typeof bg === "string" ? undefined : backgroundCss(bg),
        }} />
        <span className="text-sm text-ink-700">پس‌زمینهٔ صفحه {state.activePage + 1}</span>
      </div>
      <div role="tablist" aria-label="نوع پس‌زمینه" className={`${compact?"mb-1.5":"mb-4"} flex flex-wrap gap-1.5`}>
        {BACKGROUND_TABS.map(({ id: key, label }, index) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${id}-${key}`}
            aria-controls={`${id}-panel-${key}`}
            aria-selected={tab === key}
            tabIndex={tab === key ? 0 : -1}
            onClick={() => setPickedTab(key)}
            onKeyDown={(event) => {
              const last = BACKGROUND_TABS.length - 1;
              const next = event.key === "ArrowLeft" ? (index + 1) % (last + 1)
                : event.key === "ArrowRight" ? (index + last) % (last + 1)
                : event.key === "Home" ? 0 : event.key === "End" ? last : null;
              if (next === null) return;
              event.preventDefault();
              setPickedTab(BACKGROUND_TABS[next].id);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
            }}
            className={compactTagStyle(tab === key)}
          >
            {label}
          </button>
        ))}
      </div>
      {BACKGROUND_TABS.map(({ id: key }) => (
        <div key={key} role="tabpanel" id={`${id}-panel-${key}`} aria-labelledby={`${id}-${key}`} hidden={tab !== key}>
          {tab === key && (key === "solid" ? (
            <ColorPicker value={imageUrl === null && typeof bg === "string" ? bg : null} onChange={(color) => engine.setBackground(color)} />
          ) : key === "gradient" ? (
            <div className={compact?"grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-1.5":"grid grid-cols-4 gap-2"}>
              {GRADIENTS.map((g, i) => {
                const value = { type: "linear" as const, angle: g.angle, stops: g.stops.map((color, j) => ({ offset: j / (g.stops.length - 1), color })) };
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={`طیف رنگی ${i + 1}`}
                    onClick={() => engine.setBackground(value)}
                    className={`${compact?"max-h-14":""} aspect-square rounded-lg ring-1 ring-inset ring-black/10 focus-visible:outline-2 focus-visible:outline-brand-600`}
                    style={{ background: backgroundCss(value) }}
                  />
                );
              })}
            </div>
          ) : <BackgroundImages imageUrl={imageUrl} compact={compact} />)}
        </div>
      ))}
    </div>
  );
}

function BackgroundImages({ imageUrl, compact=false }: { imageUrl: string | null; compact?:boolean }) {
  const { engine, notify } = useEditor();
  const { uploads } = useEditorUploads();
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function addUpload(file: File) {
    setUploading(true);
    try {
      await uploadImage(file);
      notify("تصویر بارگذاری شد. برای اعمال، آن را انتخاب کن.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "بارگذاری تصویر انجام نشد", "error");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} hidden onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void addUpload(file);
      }} />
      <Button type="button" size={compact?"sm":"md"} className={compact?"":"w-full"} disabled={uploading} onClick={() => input.current?.click()}>
        {uploading ? <Spinner /> : <UploadIcon size={16} />}
        {uploading ? "در حال بارگذاری…" : "بارگذاری تصویر"}
      </Button>
      <p className="mt-2 text-xs text-ink-500">یک تصویر را انتخاب کن تا پس‌زمینهٔ همین صفحه شود. PNG، JPEG، WebP یا GIF تا ۱۰ مگابایت.</p>
      {uploads === null ? (
        <div className="mt-6 flex justify-center text-brand-600" role="status" aria-label="در حال دریافت تصاویر"><Spinner size={22} /></div>
      ) : uploads.length === 0 ? (
        <p className={`${compact?"mt-2":"mt-6"} text-center text-sm text-ink-500`}>هنوز تصویری بارگذاری نشده.</p>
      ) : (
        <ul className={compact?"mt-2 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-1.5":"mt-4 grid grid-cols-2 gap-2"}>
          {uploads.map(({ id, name, url }) => (
            <li key={id}>
              <button
                type="button"
                aria-label={`تنظیم ${name} به‌عنوان پس‌زمینه`}
                aria-pressed={imageUrl === url}
                title={name}
                onClick={() => void engine.setBackgroundImage(url).catch(() => notify("پس‌زمینه تنظیم نشد", "error"))}
                className="block aspect-square w-full overflow-hidden rounded-lg bg-ink-100 ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-brand-600 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- authenticated upload served by the API */}
                <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LayersPanel() {
  const { engine, state } = useEditor();
  const [editing, setEditing] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  if (!state.layers.length) return <p className="mt-8 text-center text-sm text-ink-500">این صفحه هنوز عنصری ندارد.</p>;
  return (
    <ul className="space-y-1" aria-label="لایه‌ها از بالا به پایین">
      {state.layers.map((layer, index) => (
        <li
          key={layer.id}
          draggable={editing !== layer.id}
          onDragStart={(e) => {
            setDragId(layer.id);
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (dragId && dragId !== layer.id) engine.moveLayer(dragId, index);
            setDragId(null);
          }}
          className={`group flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm ${layer.selected ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-ink-50"} ${dragId === layer.id ? "opacity-50" : ""}`}
        >
          <GripVertical size={14} className="shrink-0 cursor-grab text-ink-300" aria-hidden="true" />
          {editing === layer.id ? (
            <input
              autoFocus
              defaultValue={layer.name}
              aria-label="نام لایه"
              className="h-7 min-w-0 flex-1 rounded border border-brand-500 px-1.5 text-sm"
              onBlur={(e) => {
                engine.renameLayer(layer.id, e.target.value);
                setEditing(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                if (e.key === "Escape") setEditing(null);
              }}
            />
          ) : (
            <button
              type="button"
              className={`min-w-0 flex-1 truncate py-1 text-start ${layer.visible ? "text-ink-800" : "text-ink-400"}`}
              onClick={(e) => engine.selectLayer(layer.id, e.shiftKey || e.metaKey || e.ctrlKey)}
              onDoubleClick={() => setEditing(layer.id)}
              title="برای انتخاب کلیک کن، برای تغییر نام دوبار کلیک کن و برای جابه‌جایی بکش."
            >
              {layer.name}
              <span className="ms-1.5 text-xs text-ink-400">{layer.type}</span>
            </button>
          )}
          <button type="button" onClick={() => engine.toggleLayerLock(layer.id)} aria-label={layer.locked ? "باز کردن قفل لایه" : "قفل کردن لایه"} title={layer.locked ? "Unlock" : "Lock"} className={`rounded p-1 hover:bg-ink-100 ${layer.locked ? "text-brand-700" : "text-ink-400 opacity-0 group-hover:opacity-100 focus:opacity-100"}`}>
            {layer.locked ? <Lock size={14} /> : <Unlock size={14} />}
          </button>
          <button type="button" onClick={() => engine.toggleLayerVisibility(layer.id)} aria-label={layer.visible ? "پنهان کردن لایه" : "نمایش لایه"} title={layer.visible ? "Hide" : "Show"} className={`rounded p-1 hover:bg-ink-100 ${layer.visible ? "text-ink-400 opacity-0 group-hover:opacity-100 focus:opacity-100" : "text-ink-700"}`}>
            {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
        </li>
      ))}
    </ul>
  );
}

type Version = { id: string; label: string | null; thumbnail: string | null; createdAt: number };

export function HistoryPanel({ saveNow }: { saveNow: () => Promise<boolean> }) {
  const { engine, designId, notify } = useEditor();
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const fetchVersions = useCallback(() => api<{ versions: Version[] }>(`/api/designs/${designId}/versions`).then((d) => d.versions), [designId]);
  const load = useCallback(async () => {
    try {
      setVersions(await fetchVersions());
    } catch (err) {
      notify(err instanceof Error ? err.message : "تاریخچه بارگذاری نشد", "error");
    }
  }, [fetchVersions, notify]);

  useEffect(() => {
    let alive = true;
    fetchVersions()
      .then((v) => alive && setVersions(v))
      .catch((err: unknown) => alive && notify(err instanceof Error ? err.message : "تاریخچه بارگذاری نشد", "error"));
    return () => {
      alive = false;
    };
  }, [fetchVersions, notify]);

  async function saveVersion() {
    setBusy(true);
    try {
      if (!(await saveNow())) throw new Error("ذخیره انجام نشد");
      await api(`/api/designs/${designId}/versions`, { method: "POST", json: { label: label.trim() || "نسخهٔ ذخیره‌شده" } });
      setLabel("");
      notify("نسخه ذخیره شد");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "نسخه ذخیره نشد", "error");
    } finally {
      setBusy(false);
    }
  }

  async function restore(v: Version) {
    if (!confirm("این نسخه بازیابی شود؟ برای برگشت به طرح فعلی از بازگردانی استفاده کن.")) return;
    try {
      const { doc } = await api<{ doc: DesignDoc }>(`/api/designs/${designId}/versions/${v.id}`);
      await engine.replaceDoc(doc);
      notify("نسخه بازیابی شد");
    } catch (err) {
      notify(err instanceof Error ? err.message : "بازیابی انجام نشد", "error");
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void saveVersion();
        }}
        className="flex gap-2"
      >
        <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder="نام نسخه (اختیاری)" aria-label="نام نسخه" />
        <Button type="submit" disabled={busy}>
          {busy ? <Spinner /> : "Save"}
        </Button>
      </form>
      <p className="mt-2 text-xs text-ink-500">هنگام ویرایش هر ۱۰ دقیقه یک نسخهٔ خودکار ذخیره می‌شود.</p>
      {versions === null ? (
        <div className="mt-6 flex justify-center text-brand-600">
          <Spinner size={22} />
        </div>
      ) : versions.length === 0 ? (
        <div className="mt-8 text-center text-sm text-ink-500">
          <History className="mx-auto mb-2 text-ink-300" size={32} />
          هنوز نسخه‌ای ذخیره نشده
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {versions.map((v) => (
            <li key={v.id} className="flex items-center gap-3 rounded-lg p-2 ring-1 ring-ink-100">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-ink-100">
                {/* eslint-disable-next-line @next/next/no-img-element -- stored data URL */}
                {v.thumbnail && <img src={v.thumbnail} alt="" className="max-h-full max-w-full" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-800">{v.label ?? "ذخیرهٔ خودکار"}</p>
                <p className="text-xs text-ink-500">{new Date(v.createdAt).toLocaleString("fa-IR")}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => restore(v)}>
                بازیابی
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
