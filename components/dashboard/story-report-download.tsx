"use client";

import { Clock, Download, Image as ImageIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DesignPreview } from "@/components/design-preview";
import { Dialog } from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import { studioCard, studioMeta, studioThumb, studioTitle } from "./workspace-style";
import type { DesignDoc } from "@/lib/design/types";

export function StoryReportCard({ designId, outputId, code, createdAt, registeredAt }: {
  designId: string; outputId: string; code: string; createdAt: number; registeredAt: string;
}) {
  const alt = `پیش‌نمایش پوستر ${code}`;
  const tile = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [open, setOpen] = useState(false);
  const [poster, setPoster] = useState<DesignDoc | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    if (!tile.current || near) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setNear(true);
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(tile.current);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || poster || previewError) return;
    let active = true;
    void api<{ poster: DesignDoc }>(`/api/reports/${designId}/outputs/${outputId}`)
      .then(result => { if (active) setPoster(result.poster); })
      .catch(() => { if (active) setPreviewError(true); });
    return () => { active = false; };
  }, [near, poster, previewError, designId, outputId]);

  function openPreview() {
    setNear(true);
    setPreviewError(false);
    setOpen(true);
  }

  async function download() {
    setBusy(true); setDownloadError("");
    try {
      // A downloaded PNG always uses a fresh, authorized response.
      const { poster: fresh } = await api<{ poster: DesignDoc }>(`/api/reports/${designId}/outputs/${outputId}`);
      const { downloadPosterPng } = await import("@/components/editor/export");
      await downloadPosterPng(fresh, { filenameStem: `ghesse-${code}` });
    } catch (cause) {
      setDownloadError(cause instanceof Error ? cause.message : "خروجی دانلود نشد.");
    } finally { setBusy(false); }
  }

  const page = poster?.pages[0];
  const previewSize = "h-[min(55dvh,32rem)] overflow-hidden rounded-xl bg-[#eeeaf3] p-2";
  return <li className={`group min-w-0 ${studioCard} focus-within:border-[#9e64eb]`}>
    <div ref={tile} className="min-w-0">
      <button type="button" aria-label={alt} aria-haspopup="dialog" onClick={openPreview}
        className={`${studioThumb} w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-300`}>
        {page && poster
          ? <DesignPreview page={page} width={poster.width} height={poster.height} maxSize={320} fit="contain"
              className="h-full w-full bg-transparent! transition-transform duration-300 group-hover:scale-105 [&>div]:bg-white/5!" alt="" />
          : <ImageIcon size={28} aria-hidden="true" className={previewError ? "text-white/35" : "motion-safe:animate-pulse text-white/20"} />}
      </button>
    </div>
    <div className="mt-2.5 flex items-center justify-between gap-1">
      <h3 className={`min-w-0 ${studioTitle}`}><bdi dir="ltr" title={outputId}>{code}</bdi></h3>
      <button type="button" disabled={busy} onClick={() => void download()} title="دانلود PNG"
        aria-label={`دانلود پوستر (PNG) · ${code}`} aria-busy={busy}
        className="shrink-0 rounded-md p-1.5 text-violet-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-50">
        <Download size={16} aria-hidden="true" />
      </button>
    </div>
    <div className={`mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 ${studioMeta}`}>
      <time dateTime={new Date(Number(createdAt)).toISOString()} title="زمان ثبت به وقت تهران" className="flex items-center gap-1"><Clock size={12} aria-hidden="true" />{registeredAt}</time>
    </div>
    {previewError && !open && <p className="mt-2 text-xs text-[#ddd0e9]">برای تلاش دوباره، پوستر را باز کن.</p>}
    {downloadError && !open && <p role="alert" className="mt-2 break-words text-xs text-rose-200">{downloadError}</p>}
    <Dialog open={open} onClose={() => setOpen(false)} title={code} width="max-w-3xl">
      <div className="space-y-4">
        {page && poster ? <div className={previewSize}>
          <DesignPreview page={page} width={poster.width} height={poster.height} maxSize={1000} fit="contain" className="h-full w-full bg-transparent!" alt={alt} />
        </div> : previewError
          ? <button type="button" onClick={() => setPreviewError(false)} className="rounded-lg border border-ink-300 px-3 py-2 text-sm">تلاش دوباره برای پیش‌نمایش</button>
          : <div className={previewSize} role="status" aria-label="بارگیری پوستر" aria-busy="true"><div className="mx-auto h-full w-[min(65%,15rem)] rounded-lg bg-white/80 motion-safe:animate-pulse" /></div>}
        <p className="flex flex-wrap gap-2 text-xs text-ink-600"><span>زمان ثبت: {registeredAt} (تهران)</span></p>
        <button type="button" disabled={busy} onClick={() => void download()}
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50">
          {busy ? "در حال آماده‌سازی…" : "دانلود پوستر (PNG)"}
        </button>
        {downloadError && <p role="alert" className="text-sm text-red-700">{downloadError}</p>}
      </div>
    </Dialog>
  </li>;
}
