"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useStoryReporting, type StoryReporting } from "@/components/use-story-reporting";
import { useParticipantCounter, type ParticipantCounterConfig } from "@/components/use-participant-counter";
import { applyParticipantCount, canCountRenderedResult, isParticipantResultPage } from "@/lib/design/participant-counter";
import { applyStory, buildStory } from "@/lib/design/story-poster";
import { applyFestivalResult, festivalChoicesFromEntries } from "@/lib/design/book-festival";
import { Logo } from "@/components/ui/logo";
import { checkboxChoices, makePersonalizedPoster, MAX_PHOTO_BYTES, personalizePoster, PHOTO_TYPES, posterPageDownload, posterSentenceInputFields, POSTER_TEXT_FORMATS } from "@/lib/design/poster-fields";
import { boundPosterButton, destination, hasNavigation, isPosterUtilityAction, posterInvitationUrl, usesPosterButtonSkin } from "@/lib/design/navigation";
import { readPosterText } from "@/lib/design/poster-fields";
import { posterAtViewport, type PosterPixelScale } from "@/lib/design/responsive-poster";
import { hasPageTransitions, PAGE_TRANSITION_MS, transitionForPages } from "@/lib/design/page-transitions";
import { isGuidedEvent, guidedDestination, guidedHistoryAfter } from "@/lib/design/guided-event";
import type { DesignDoc, PosterField } from "@/lib/design/types";
import { findInlineFields, PosterPage, type PosterEntries, type PosterPhotos } from "@/components/poster-page";

export function PosterForm({ title, doc, responsive = false, presentation = false, defaultControls = false, storyReporting, participantCounter }: { title: string; doc: DesignDoc; responsive?: boolean; presentation?: boolean; defaultControls?: boolean; storyReporting?: StoryReporting; participantCounter?: ParticipantCounterConfig }) {
  const [current, setCurrent] = useState(0);
  const guided = isGuidedEvent(doc.pages);
  const guidedHistory = useRef<number[]>([]);
  const pendingGuidedMove = useRef<{from:number;to:number;target:string}|null>(null);
  const activeFrame = useRef<HTMLDivElement>(null);
  const storyStack = useRef<HTMLElement>(null);
  const focusStoryPage = useRef(false);
  const [preparingPage, setPreparingPage] = useState<number | null>(null);
  const [outgoingPage, setOutgoingPage] = useState<number | null>(null);
  const hasActions = useMemo(() => hasNavigation(doc), [doc]);
  const interactive = presentation || responsive || hasActions;
  const isStory = Boolean(doc.storyPoster);
  const animatedStack = interactive && (isStory || hasPageTransitions(doc.pages));
  const activeEffect = outgoingPage === null ? undefined : transitionForPages(doc.pages, outgoingPage, current);
  const matchFrameForExport = responsive || isStory;
  const [showFields, setShowFields] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [entries, setEntries] = useState<PosterEntries>({});
  useStoryReporting(storyReporting, doc, current, entries);
  const [photos, setPhotos] = useState<PosterPhotos>({});
  const { count: participantCount, register: registerParticipant } = useParticipantCounter(participantCounter);
  const objectUrls = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [sharePanel, setSharePanel] = useState<"image" | "invite" | "download" | null>(null);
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
  const festivalChoices = useMemo(() => festivalChoicesFromEntries(doc, entries), [doc, entries]);
  const storyLines = useMemo(() => buildStory(doc, entries), [doc, entries]);
  const cardChoiceIds = useMemo(() => doc.storyPoster ? new Set(doc.storyPoster.questionIds) : undefined, [doc.storyPoster]);
  const liveDoc = useMemo(() => doc.storyPoster ? applyStory(doc, storyLines) : festivalChoices ? applyFestivalResult(doc, festivalChoices) : doc, [doc, festivalChoices, storyLines]);
  // Story choices only update the live radio and the final text. Rebuilding the
  // question canvas/controls during a tap unmounts the focused radio and flashes.
  const storyCanvas = useMemo(() => doc.storyPoster ? applyStory(doc, null) : null, [doc]);
  const storyResultInStack = [current, preparingPage, outgoingPage].some(
    index => index !== null && doc.pages[index]?.id === doc.storyPoster?.pageId,
  );
  const artValuesKey = JSON.stringify(Object.entries(entries).filter(([id]) => !cardChoiceIds?.has(id)));
  const artValues = useMemo(() => new Map<string, string>(JSON.parse(artValuesKey)), [artValuesKey]);
  const prepareArt = useCallback((source: DesignDoc) => {
    function mask(layer: DesignDoc["pages"][number]["objects"][number]): typeof layer {
      if (!fallback && posterSentenceInputFields(layer, inlineFields).length) return { ...layer, visible: false };
      return Array.isArray(layer.objects) ? { ...layer, objects: layer.objects.map(mask) } : layer;
    }
    const clean = personalizePoster({ ...source, pages: source.pages.map(page => ({ ...page, objects: page.objects.map(mask) })) }, artValues, true);
    function fill(layer: DesignDoc["pages"][number]["objects"][number]): typeof layer {
      if (usesPosterButtonSkin(layer) && boundPosterButton(layer, inlineFields)) return { ...layer, visible: false };
      return Array.isArray(layer.objects) ? { ...layer, objects: layer.objects.map(fill) } : layer;
    }
    return clean.pages.map(page => ({ ...page, objects: page.objects.map(fill) }));
  }, [artValues, inlineFields, fallback]);
  const questionArt = useMemo(() => storyCanvas ? prepareArt(storyCanvas) : null, [prepareArt, storyCanvas]);
  const dynamicArt = useMemo(() => !isStory || storyResultInStack ? prepareArt(liveDoc) : null, [isStory, liveDoc, prepareArt, storyResultInStack]);
  const basePages = useMemo(() => questionArt?.map((page, index) => page.id === doc.storyPoster?.pageId
    ? dynamicArt?.[index] ?? page
    : page) ?? dynamicArt ?? doc.pages, [questionArt, dynamicArt, doc]);
  // Only pages with the counter change when the public total refreshes.
  const pages = useMemo(() => applyParticipantCount({ ...doc, pages: basePages }, participantCount).pages,
    [doc, basePages, participantCount]);
  const formFields = (doc.posterFields ?? []).filter((field) => field.kind !== "button" && (fallback || !inlineIds.has(field.id)));

  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  useEffect(() => {
    return () => { if (shareImage) URL.revokeObjectURL(shareImage.src); };
  }, [shareImage]);

  useEffect(() => {
    if (preparingPage === null) return;
    const pending = storyStack.current?.querySelector(`[data-story-page="${preparingPage}"]`);
    if (!pending) return;
    let finished = false;
    function promote() {
      if (finished) return;
      const frame = pending?.querySelector("[data-poster-controls-ready]");
      const art = frame?.querySelector<HTMLImageElement>(".poster-art img");
      if (!art?.complete || !art.naturalWidth) return;
      finished = true;
      const movement = pendingGuidedMove.current;
      if(movement && movement.to === preparingPage) guidedHistory.current = guidedHistoryAfter(guidedHistory.current,movement.from,movement.target);
      pendingGuidedMove.current=null;
      setOutgoingPage(current);
      setCurrent(preparingPage!);
      setPreparingPage(null);
    }
    const observer = new MutationObserver(promote);
    observer.observe(pending, { subtree: true, childList: true, attributes: true,
      attributeFilter: ["data-poster-controls-ready", "src"] });
    pending.addEventListener("load", promote, true);
    const timeout = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      focusStoryPage.current = false;
      pendingGuidedMove.current=null;
      setPreparingPage(null);
      setError("این صفحه باز نشد. دوباره تلاش کن.");
    }, 8_000);
    promote();
    return () => {
      observer.disconnect();
      pending.removeEventListener("load", promote, true);
      clearTimeout(timeout);
    };
  }, [current, preparingPage]);

  useEffect(() => {
    if (outgoingPage === null) return;
    if (activeEffect === "none" || (!isStory && !activeEffect) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => setOutgoingPage(null));
      });
      return () => window.cancelAnimationFrame(frame);
    }
    const cleanup = window.setTimeout(() => setOutgoingPage(null), (!activeEffect ? 200 : PAGE_TRANSITION_MS) + 60);
    return () => clearTimeout(cleanup);
  }, [activeEffect, isStory, outgoingPage]);

  useEffect(() => {
    if (!focusStoryPage.current) return;
    focusStoryPage.current = false;
    storyStack.current?.querySelector<HTMLElement>(`[data-story-page="${current}"]`)?.focus({ preventScroll: true });
  }, [current]);

  // Count successful results even when the visitor does not download the image.
  // Never run this in the private preview or static GitHub version.
  useEffect(() => {
    if (!participantCounter?.token || !canCountRenderedResult(doc, current, entries, photos)) return;
    const frame = activeFrame.current;
    if (!frame) return;
    let submitted = false;
    function ready() {
      if (submitted) return;
      const image = frame?.querySelector<HTMLImageElement>(".poster-art img");
      if (!image?.complete || !image.naturalWidth || !frame?.hasAttribute("data-poster-controls-ready")) return;
      submitted = true;
      void registerParticipant(doc.pages[current].id);
    }
    const observer = new MutationObserver(ready);
    observer.observe(frame, {childList:true,subtree:true,attributes:true,attributeFilter:["src","data-poster-controls-ready"]});
    frame.addEventListener("load", ready, true);
    ready();
    return () => {observer.disconnect(); frame.removeEventListener("load",ready,true);};
  }, [participantCounter?.token, doc, current, entries, photos, registerParticipant]);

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
    if (preparingPage !== null || outgoingPage !== null) return;
    if (target === "restart") {
      if (!window.confirm("فال‌های این نوبت پاک شوند و دوباره از ابتدا شروع کنیم؟")) return;
      for (const url of objectUrls.current.values()) URL.revokeObjectURL(url);
      objectUrls.current.clear();
      guidedHistory.current=[]; pendingGuidedMove.current=null;
      setEntries({}); setPhotos({}); setCurrent(0); setError(""); setPendingTarget(null); setShowFields(false);
      return;
    }
    if (target === "download") {
      if (busy) return;
      // The story download is a single action; keep the crisper frame-sized export.
      if (isStory) void downloadPoster(true, 2);
      else if (matchFrameForExport) setSharePanel("download");
      else void downloadPoster(true);
      return;
    }
    if (target === "share") { void prepareShare(); return; }
    if (target === "invite") {
      setShareUrl(posterInvitationUrl(window.location.href));
      setShareNotice("");
      setSharePanel("invite");
      return;
    }
    const next = guided ? guidedDestination(doc,current,target,entries,guidedHistory.current) : destination(doc,current,target);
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
    if (doc.storyPoster?.pageId === doc.pages[next].id && !storyLines) {
      setError("برای ساخت قصه، هر چهار سؤال را جواب بده. هر سؤال باید چهار گزینه داشته باشد.");
      return;
    }
    if (doc.bookFestival?.pageId === doc.pages[next].id && !festivalChoices) {
      setError("برای دیدن نتیجه، هر چهار گزینه را انتخاب کن. اگر گزینه‌ها را در ویرایشگر عوض کردی، تعدادشان را مثل نمونه نگه دار.");
      return;
    }
    setPendingTarget(null);
    setError("");
    if (animatedStack && next !== current) {
      if(guided) pendingGuidedMove.current={from:current,to:next,target};
      focusStoryPage.current = Boolean(document.activeElement?.matches(":focus-visible"));
      setPreparingPage(next);
    } else {
      if(guided) guidedHistory.current=guidedHistoryAfter(guidedHistory.current,current,target);
      setCurrent(next);
    }
  }

  function posterData() {
    const data = new FormData();
    for (const [id, value] of Object.entries(entries)) data.set(id, value);
    for (const [id, photo] of Object.entries(photos)) data.set(id, photo.file);
    return data;
  }

  function currentPageForExport(pixelScale: PosterPixelScale = 2) {
    const frame = activeFrame.current;
    // The preview uses the same measured frame. Don't infer its export size
    // from a breakpoint or the device's hardware pixel ratio.
    const viewport = matchFrameForExport ? frame?.getBoundingClientRect() : undefined;
    if (matchFrameForExport && (!viewport || viewport.width < 1 || viewport.height < 1)) {
      throw new Error("کادر پوستر هنوز آماده نیست. دوباره تلاش کن.");
    }
    const sized = posterAtViewport(applyParticipantCount(liveDoc, participantCount), viewport, pixelScale);
    return { document: posterPageDownload(sized, current), exactPixels: matchFrameForExport };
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
      const page = currentPageForExport(isStory ? 1 : 2);
      const output = await makePersonalizedPoster(page.document, posterData());
      const { renderPosterPngFile } = await import("@/components/editor/export");
      const file = await renderPosterPngFile(output, { exactPixels: page.exactPixels, pageNumber: current + 1 });
      if (shareRequest.current !== request) return;
      if (isParticipantResultPage(doc, doc.pages[current].id)) void registerParticipant(doc.pages[current].id);
      setShareImage({ src: URL.createObjectURL(file), file });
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

  async function downloadPoster(currentPageOnly = false, pixelScale: PosterPixelScale = 2) {
    if (busy) return;
    if (sharePanel === "download") closeSharePanel();
    setBusy(true);
    setError("");
    try {
      const page = currentPageOnly ? currentPageForExport(pixelScale) : undefined;
      const output = await makePersonalizedPoster(page?.document ?? applyParticipantCount(liveDoc, participantCount), posterData());
      const { downloadPosterPng } = await import("@/components/editor/export");
      await downloadPosterPng(output, { exactPixels: page?.exactPixels, pageNumber: currentPageOnly ? current + 1 : undefined });
      if (isParticipantResultPage(doc, doc.pages[current].id)) void registerParticipant(doc.pages[current].id);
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
  const guidedControls = defaultControls || guided;
  const offerBack = (guidedControls || Boolean(doc.storyPoster)) && current > 0 && !pageActions.has("previous") && !pageActions.has(doc.pages[current - 1].id);
  const offerNext = guidedControls && current + 1 < doc.pages.length && !pageActions.has("next") && !pageActions.has(doc.pages[current + 1].id);
  const offerDownload = guidedControls && current === doc.pages.length - 1 && !pageActions.has("download");
  const background = liveDoc.pages[current].background;
  const surround = typeof background === "string" ? background : `linear-gradient(${background.angle}deg, ${background.stops.map(({ color, offset }) => `${color} ${offset * 100}%`).join(", ")})`;

  return (
    <main style={interactive ? { "--poster-surround": surround, "--poster-ratio": doc.width / doc.height } as CSSProperties : undefined} aria-label={title} className={interactive ? `poster-presentation grid min-h-dvh w-full place-items-center${responsive ? " poster-responsive" : ""}${isStory ? " poster-story-presentation" : ""}` : "mx-auto w-full max-w-5xl px-4 py-8 sm:px-6"}>
      {!interactive && <>
      <Logo />
      <h1 className="mb-1 mt-5 text-2xl font-semibold text-ink-900" dir="auto">{title}</h1>
      {inlineIds.size > 0 && <p className="mb-4 text-sm text-ink-600">برای نوشتن یا افزودن عکس، روی یکی از بخش‌های مشخص‌شده بزن.</p>}
      </>}
      <form className={interactive ? "poster-presentation-form relative w-full" : "space-y-5"} onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!interactive) void downloadPoster(); }}>
        <section ref={animatedStack ? storyStack : undefined} data-page-effect={activeEffect ?? (isStory ? "legacy" : "none")} data-page-direction={outgoingPage !== null && current < outgoingPage ? "back" : "forward"} className={animatedStack ? "poster-story-stack poster-transition-stage" : interactive ? "" : "space-y-5"} aria-label="پوستر قابل‌ویرایش">
          {interactive && <p role="status" className="sr-only">صفحهٔ {(current + 1).toLocaleString("fa-IR")} از {doc.pages.length.toLocaleString("fa-IR")}</p>}
          {pages.map((page, index) => {
            const active = index === current;
            const waiting = animatedStack && index === preparingPage;
            const outgoing = animatedStack && index === outgoingPage;
            if (interactive && !active && !waiting && !outgoing) return null;
            const poster = <PosterPage frameRef={interactive && active ? activeFrame : undefined} bare={interactive} responsive={responsive} key={page.id} page={page} layoutPage={(storyCanvas ?? liveDoc).pages[index]} width={doc.width} height={doc.height} alt={`${title}, page ${index + 1}`}
              fields={inlineFields} cardChoiceIds={cardChoiceIds} entries={entries} photos={photos} disabled={busy}
              onNavigate={interactive ? navigate : undefined} canNavigate={target => isPosterUtilityAction(target) || destination(doc, index, target) !== undefined}
              onEntry={changeEntry} onPhoto={changePhoto} onLayoutError={onLayoutError} />;
            if (!animatedStack) return poster;
            const layer = waiting ? "waiting" : outgoing ? "outgoing" : outgoingPage === null ? "active" : "entering";
            return <div key={page.id} data-story-page={index} data-story-layer={layer} tabIndex={-1}
              className="poster-story-layer" inert={!active} aria-hidden={!active || undefined}
              onAnimationEnd={layer === "entering" ? event => {
                if (event.target === event.currentTarget && event.animationName.startsWith("poster-")) setOutgoingPage(null);
              } : undefined}>
              {poster}
            </div>;
          })}
        </section>
        {interactive && (offerBack || offerNext || offerDownload) && !showFields && !pendingTarget && (
          <nav aria-label="کنترل‌های تکمیلی پوستر" className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap justify-center gap-2">
            {offerBack && <Button type="button" onClick={() => navigate("previous", false)}>قبلی</Button>}
            {offerNext && <Button type="button" onClick={() => navigate("next", true)}>بعدی</Button>}
            {offerDownload && <Button type="button" onClick={() => navigate("download", true)}>دانلود پوستر</Button>}
          </nav>
        )}
        {interactive && !guidedControls && !hasActions && !showFields && !pendingTarget && (doc.pages.length > 1 || formFields.length > 0) && (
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
              field.kind === "choice" && field.choiceView === "checkboxes" ? (
                <fieldset key={field.id} className="space-y-1 text-sm text-ink-700">
                  <legend className="font-medium">{field.label}{field.required && " *"}</legend>
                  {field.options.map((option) => {
                    const chosen = checkboxChoices(entries[field.id] ?? "") ?? [];
                    const checked = chosen.includes(option);
                    return <label key={option} className="flex items-center gap-2">
                      <input type="checkbox" checked={checked} onChange={() =>
                        changeEntry(field, JSON.stringify(checked ? chosen.filter(value => value !== option) : [...chosen, option]))} />
                      {option}
                    </label>;
                  })}
                </fieldset>
              ) : <label key={field.id} className="block space-y-1 text-sm font-medium text-ink-700">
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
      <Dialog open={sharePanel !== null} onClose={closeSharePanel} title={sharePanel === "download" ? "دانلود پوستر" : sharePanel === "invite" ? "دعوت به پوستر" : "اشتراک‌گذاری پوستر"}>
        {sharePanel === "download" ? <div className="space-y-3">
          <p className="text-sm text-ink-600">کادر و ترکیب تصویر در هر دو نسخه یکی است. نسخهٔ واضح‌تر پیکسل بیشتری دارد و زوم یا برش نمی‌خورد.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void downloadPoster(true, 1)}>هم‌اندازهٔ نمایش</Button>
            <Button type="button" variant="secondary" onClick={() => void downloadPoster(true, 2)}>واضح‌تر (۲×)</Button>
          </div>
        </div> : sharePanel === "invite" ? <div className="space-y-3">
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
              <a href={shareImage.src} download={shareImage.file.name} className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium hover:bg-ink-50">دانلود تصویر</a>
            </div>
          </>}
        </div> : null}
        {shareNotice && <p role="status" className="mt-3 text-sm text-ink-700">{shareNotice}</p>}
      </Dialog>
    </main>
  );
}
