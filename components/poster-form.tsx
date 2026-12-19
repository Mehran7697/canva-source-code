"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/ui/logo";
import { makePersonalizedPoster, MAX_PHOTO_BYTES, personalizePoster, PHOTO_TYPES, posterPageDownload, POSTER_TEXT_FORMATS } from "@/lib/design/poster-fields";
import { boundPosterButton, destination, hasNavigation, isPosterUtilityAction, posterInvitationUrl, usesPosterButtonSkin } from "@/lib/design/navigation";
import { readPosterText } from "@/lib/design/poster-fields";
import type { DesignDoc, PosterField } from "@/lib/design/types";
import { findInlineFields, PosterPage, type PosterEntries, type PosterPhotos } from "@/components/poster-page";

export function PosterForm({ title, doc, responsive = false, presentation = false, defaultControls = false }: { title: string; doc: DesignDoc; responsive?: boolean; presentation?: boolean; defaultControls?: boolean }) {
  const [current, setCurrent] = useState(0);
  const hasActions = useMemo(() => hasNavigation(doc), [doc]);
  const interactive = presentation || responsive || hasActions;
  const [showFields, setShowFields] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [entries, setEntries] = useState<PosterEntries>({});
  const [photos, setPhotos] = useState<PosterPhotos>({});
  const objectUrls = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [sharePanel, setSharePanel] = useState<"image" | "invite" | null>(null);
  const [shareImage, setShareImage] = useState<{ src: string; file: File } | null>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [shareNotice, setShareNotice] = useState("");
  const shareRequest = useRef(0);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const onLayoutError = useCallback(() => setFallback(true), []);

  const inlineFields = useMemo(() => new Map(
    (doc.posterFields ?? []).filter((field) => field.showOnPoster).map((field) => [field.id, field]),
  ), [doc]);
  const inlineIds = useMemo(() => {
    const result = new Set<string>();
    for (const page of doc.pages) findInlineFields(page.objects, inlineFields, result);
    return result;
  }, [doc, inlineFields]);
  const base = useMemo(() => {
    const clean = personalizePoster(doc, new Map(Object.entries(entries)), true);
    function fill(layer: DesignDoc["pages"][number]["objects"][number]): typeof layer {
      if (usesPosterButtonSkin(layer) && boundPosterButton(layer, inlineFields)) return { ...layer, visible: false };
      return Array.isArray(layer.objects) ? { ...layer, objects: layer.objects.map(fill) } : layer;
    }
    return { ...clean, pages: clean.pages.map(page => ({ ...page, objects: page.objects.map(fill) })) };
  }, [doc, entries, inlineFields]);
  const formFields = (doc.posterFields ?? []).filter((field) => field.kind !== "button" && (fallback || !inlineIds.has(field.id)));

  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  function changeEntry(field: PosterField, value: string) {
    setEntries((current) => ({ ...current, [field.id]: value }));
    setError("");
  }

  function changePhoto(field: PosterField, file: File) {
    if (!PHOTO_TYPES.includes(file.type) || !file.size || file.size > MAX_PHOTO_BYTES) {
      setError(`برای «${field.label}» عکس JPG، PNG یا WebP تا ۱۰ مگابایت انتخاب کن.`);
      return;
    }
    const url = URL.createObjectURL(file);
    const previous = objectUrls.current.get(field.id);
    if (previous) URL.revokeObjectURL(previous);
    objectUrls.current.set(field.id, url);
    setPhotos((current) => ({ ...current, [field.id]: { file, url } }));
    setError("");
  }

  function navigate(target: string, validate: boolean) {
    if (target === "download") { void downloadPoster(true); return; }
    if (target === "share") { void prepareShare(); return; }
    if (target === "invite") {
      setShareUrl(posterInvitationUrl(window.location.href));
      setShareNotice("");
      setSharePanel("invite");
      return;
    }
    const next = destination(doc, current, target);
    if (next === undefined) return;
    if (validate) {
      const ids = new Set<string>();
      findInlineFields(doc.pages[current].objects, inlineFields, ids);
      for (const field of formFields) ids.add(field.id);
      for (const field of doc.posterFields ?? []) {
        if (field.kind === "button" || !ids.has(field.id)) continue;
        try {
          if (field.kind === "photo") {
            if (field.required && !photos[field.id]) throw new Error(`برای «${field.label}» یک عکس انتخاب کن.`);
          } else readPosterText(field, entries[field.id] ?? "");
        } catch (failure) {
          if (formFields.some(item => item.id === field.id)) setPendingTarget(target);
          setError(failure instanceof Error ? failure.message : `لطفاً «${field.label}» را تکمیل یا اصلاح کن.`);
          return;
        }
      }
    }
    setPendingTarget(null);
    setCurrent(next);
    setError("");
  }

  function posterData() {
    const data = new FormData();
    for (const [id, value] of Object.entries(entries)) data.set(id, value);
    for (const [id, photo] of Object.entries(photos)) data.set(id, photo.file);
    return data;
  }

  function closeSharePanel() {
    shareRequest.current++;
    setSharePanel(null);
    setShareImage(null);
    setShareNotice("");
  }

  async function prepareShare() {
    if (busy) return;
    const request = ++shareRequest.current;
    setSharePanel("image");
    setShareImage(null);
    setShareNotice("");
    setBusy(true);
    try {
      const output = await makePersonalizedPoster(posterPageDownload(doc, current), posterData());
      const { renderPosterPng } = await import("@/components/editor/export");
      const src = await renderPosterPng(output);
      if (shareRequest.current !== request) return;
      const bytes = Uint8Array.from(atob(src.slice(src.indexOf(",") + 1)), (c) => c.charCodeAt(0));
      setShareImage({ src, file: new File([bytes], "poster.png", { type: "image/png" }) });
    } catch (error) {
      if (shareRequest.current === request) setShareNotice(error instanceof Error ? error.message : "آماده‌سازی تصویر انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function shareWithDevice(data: ShareData, fallback: string) {
    setShareNotice("");
    try {
      await navigator.share(data);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setShareNotice(fallback);
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareNotice("پیوند دعوت کپی شد.");
    } catch {
      setShareNotice("نشانی بالا را انتخاب و دستی کپی کن.");
    }
  }

  async function downloadPoster(currentPageOnly = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const output = await makePersonalizedPoster(currentPageOnly ? posterPageDownload(doc, current) : doc, posterData());
      const { downloadPosterPng } = await import("@/components/editor/export");
      await downloadPosterPng(output);
    } catch (error) {
      setError(error instanceof Error ? error.message : "پوستر دانلود نشد.");
    } finally {
      setBusy(false);
    }
  }

  const pageActions = new Set<string>();
  if (defaultControls) {
    function collect(layers: DesignDoc["pages"][number]["objects"]) {
      for (const layer of layers) {
        if (layer.visible === false) continue;
        const target = boundPosterButton(layer, inlineFields)?.target ?? layer.clickTarget;
        if (typeof target === "string") pageActions.add(target);
        if (Array.isArray(layer.objects)) collect(layer.objects);
      }
    }
    collect(doc.pages[current].objects);
  }
  const offerBack = defaultControls && current > 0 && !pageActions.has("previous") && !pageActions.has(doc.pages[current - 1].id);
  const offerNext = defaultControls && current + 1 < doc.pages.length && !pageActions.has("next") && !pageActions.has(doc.pages[current + 1].id);
  const offerDownload = defaultControls && current === doc.pages.length - 1 && !pageActions.has("download");
  const background = doc.pages[current].background;
  const surround = typeof background === "string" ? background : `linear-gradient(${background.angle}deg, ${background.stops.map(({ color, offset }) => `${color} ${offset * 100}%`).join(", ")})`;

  return (
    <main style={interactive ? { "--poster-surround": surround, "--poster-ratio": doc.width / doc.height } as CSSProperties : undefined} aria-label={title} className={interactive ? `poster-presentation grid min-h-dvh w-full place-items-center${responsive ? " poster-responsive" : ""}` : "mx-auto w-full max-w-5xl px-4 py-8 sm:px-6"}>
      {!interactive && <>
      <Logo />
      <h1 className="mb-1 mt-5 text-2xl font-semibold text-ink-900" dir="auto">{title}</h1>
      {inlineIds.size > 0 && <p className="mb-4 text-sm text-ink-600">برای نوشتن یا افزودن عکس، روی یکی از بخش‌های مشخص‌شده بزن.</p>}
      </>}
      <form className={interactive ? "poster-presentation-form relative w-full" : "space-y-5"} onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!interactive) void downloadPoster(); }}>
        <section className={interactive ? "" : "space-y-5"} aria-label="پوستر قابل‌ویرایش">
          {interactive && <p role="status" className="sr-only">صفحهٔ {(current + 1).toLocaleString("fa-IR")} از {doc.pages.length.toLocaleString("fa-IR")}</p>}
          {base.pages.map((page, index) => (!interactive || index === current) && (
            <PosterPage bare={interactive} responsive={responsive} key={page.id} page={page} layoutPage={doc.pages[index]} width={doc.width} height={doc.height} alt={`${title}, page ${index + 1}`}
              fields={inlineFields} entries={entries} photos={photos} disabled={busy}
              onNavigate={interactive ? navigate : undefined} canNavigate={target => isPosterUtilityAction(target) || destination(doc, current, target) !== undefined}
              onEntry={changeEntry} onPhoto={changePhoto} onLayoutError={onLayoutError} />
          ))}
        </section>
        {interactive && (offerBack || offerNext || offerDownload) && !showFields && !pendingTarget && (
          <nav aria-label="کنترل‌های تکمیلی پوستر" className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap justify-center gap-2">
            {offerBack && <Button type="button" onClick={() => navigate("previous", false)}>قبلی</Button>}
            {offerNext && <Button type="button" onClick={() => navigate("next", true)}>بعدی</Button>}
            {offerDownload && <Button type="button" onClick={() => navigate("download", true)}>دانلود پوستر</Button>}
          </nav>
        )}
        {interactive && !defaultControls && !hasActions && !showFields && !pendingTarget && (doc.pages.length > 1 || formFields.length > 0) && (
          <nav aria-label="کنترل‌های پوستر" className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap justify-center gap-2">
            {current > 0 && <Button type="button" onClick={() => navigate("previous", false)}>قبلی</Button>}
            {current < doc.pages.length - 1 && <Button type="button" onClick={() => navigate("next", true)}>بعدی</Button>}
            {formFields.length > 0 && <Button type="button" onClick={() => setShowFields(true)}>اطلاعات پوستر</Button>}
          </nav>
        )}
        {formFields.length > 0 && (!interactive || pendingTarget || showFields || interactive && fallback) && (
          <fieldset className={`space-y-3 rounded-xl border border-ink-200 bg-white p-4 ${interactive ? "absolute inset-x-2 bottom-2 z-20 max-h-[85dvh] overflow-auto shadow-lg" : ""}`} disabled={busy}>
            <legend className="px-1 font-medium">اطلاعات پوستر</legend>
            {formFields.map((field) => (
              <label key={field.id} className="block space-y-1 text-sm font-medium text-ink-700">
                <span dir="auto">{field.label}{field.required && " *"}{field.textFormat && ` · ${POSTER_TEXT_FORMATS[field.textFormat]}`}</span>
                {field.kind === "photo" ? (
                  <>
                    <input className="block w-full text-sm" type="file" accept={PHOTO_TYPES.join(",")} aria-required={field.required}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) changePhoto(field, file);
                        event.target.value = "";
                      }} />
                    {photos[field.id] && <span className="block break-all text-xs text-ink-600">{photos[field.id].file.name}</span>}
                  </>
                ) : field.kind === "choice" ? (
                  <select className="h-10 w-full rounded-lg border border-ink-200 bg-white px-2" dir="auto" aria-required={field.required}
                    value={entries[field.id] ?? ""} onChange={(event) => changeEntry(field, event.target.value)}>
                    <option value="">یک گزینه انتخاب کن</option>
                    {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : (
                  <Input dir="auto" maxLength={200} aria-required={field.required} value={entries[field.id] ?? ""}
                    onChange={(event) => changeEntry(field, event.target.value)} type={field.kind === "mobile" ? "tel" : "text"}
                    inputMode={field.kind === "nationalId" || field.textFormat === "digits" ? "numeric" : undefined} />
                )}
              </label>
            ))}
            {pendingTarget && <Button type="button" onClick={() => navigate(pendingTarget, true)}>ادامه</Button>}
            {showFields && !pendingTarget && <Button type="button" onClick={() => setShowFields(false)}>بازگشت به پوستر</Button>}
          </fieldset>
        )}
        {interactive && error && <p role="alert" onClick={() => setError("")} className="absolute inset-x-2 top-2 z-30 rounded-lg bg-white p-2 text-center text-sm text-danger-600 shadow">{error}</p>}
        {!interactive && <div className="space-y-2">
          <Button type="submit" disabled={busy}>{doc.pages.length > 1 ? "دانلود PNGها در فایل ZIP" : "دانلود PNG"}</Button>
          {busy && <p role="status" className="text-sm text-ink-500">در حال آماده‌سازی پوستر…</p>}
          {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
          <p className="text-xs text-ink-500">اطلاعات و عکس‌ها روی همین دستگاه پردازش می‌شوند.</p>
        </div>}
      </form>
      <Dialog open={sharePanel !== null} onClose={closeSharePanel} title={sharePanel === "invite" ? "دعوت به پوستر" : "اشتراک‌گذاری پوستر"}>
        {sharePanel === "invite" ? <div className="space-y-3">
          <p className="text-sm text-ink-600">پیوند همین پوستر را برای دوستت بفرست. عکس و پاسخ‌های تو در این پیوند قرار نمی‌گیرند.</p>
          <Input aria-label="پیوند دعوت" readOnly dir="ltr" value={shareUrl} onFocus={(event) => event.currentTarget.select()} />
          {/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) &&
            <p className="text-xs text-ink-600">این نشانی محلی است و از دستگاه دیگر باز نمی‌شود.</p>}
          <div className="flex flex-wrap gap-2">
            {typeof navigator.share === "function" && <Button type="button" onClick={() =>
              void shareWithDevice({ title, text: "به این پوستر سر بزن", url: shareUrl }, "پیوند دعوت را کپی کن و بفرست.")}>ارسال پیوند</Button>}
            <Button type="button" variant="secondary" onClick={() => void copyInvitation()}>کپی پیوند</Button>
          </div>
        </div> : sharePanel === "image" ? <div className="space-y-3">
          {!shareImage ? (!shareNotice && <p role="status" className="text-sm text-ink-600">در حال آماده‌سازی تصویر پوستر…</p>) : <>
            <p className="text-sm text-ink-600">تصویر این صفحه بدون دکمه‌ها آماده است.</p>
            <div className="flex flex-wrap gap-2">
              {typeof navigator.share === "function" && navigator.canShare?.({ files: [shareImage.file] }) &&
                <Button type="button" onClick={() => void shareWithDevice({ files: [shareImage.file], title },
                  "اشتراک‌گذاری تصویر انجام نشد. تصویر را دانلود کن و از برنامهٔ دلخواهت بفرست.")}>اشتراک‌گذاری تصویر</Button>}
              <a href={shareImage.src} download="poster.png" className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium hover:bg-ink-50">دانلود تصویر</a>
            </div>
          </>}
        </div> : null}
        {shareNotice && <p role="status" className="mt-3 text-sm text-ink-700">{shareNotice}</p>}
      </Dialog>
    </main>
  );
}
