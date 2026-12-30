"use client";

import { Check, Copy, Link2, Link2Off } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { SIZE_PRESETS } from "@/lib/design/presets";
import { MAX_DIMENSION, MIN_DIMENSION } from "@/lib/design/types";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Spinner } from "@/components/ui/input";
import { useEditor } from "./editor-context";
import { exportDesign, exportPortableProject, type ExportFormat } from "./export";
import { HealthReport } from "./health-report";

const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
  { id: "png", label: "PNG", hint: "مناسب طرح‌های متنی یا تصاویر شفاف" },
  { id: "jpeg", label: "JPG", hint: "حجم کمتر، مناسب عکس" },
  { id: "svg", label: "SVG", hint: "خروجی برداری از صفحه‌های انتخاب‌شده" },
  { id: "pdf", label: "PDF", hint: "سند چندصفحه‌ای برای چاپ یا اشتراک‌گذاری" },
];

export function DownloadDialog({ open, onClose, title }: { open: boolean; onClose: () => void; title: string }) {
  const { engine, state, notify } = useEditor();
  const [format, setFormat] = useState<ExportFormat>("png");
  const [scale, setScale] = useState(1);
  const [transparent, setTransparent] = useState(false);
  const [quality, setQuality] = useState(0.9);
  const [which, setWhich] = useState<"all" | "current">("all");
  const [busy, setBusy] = useState(false);
  const [healthReady, setHealthReady] = useState(false);
  const maxScale = Math.max(1, Math.min(4, Math.floor(8000 / Math.max(state.width, state.height))));

  async function run() {
    setBusy(true);
    try {
      const pages = which === "all" ? state.pages.map((_, i) => i) : [state.activePage];
      await exportDesign(engine.toDoc(), title, { format, scale: format === "svg" ? 1 : scale, pages, transparent, quality });
      notify("دانلود شروع شد");
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : "خروجی آماده نشد", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="دانلود">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-700">نوع فایل</legend>
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((f) => (
            <label key={f.id} className={`cursor-pointer rounded-xl p-3 ring-1 ${format === f.id ? "bg-brand-50 ring-2 ring-brand-600" : "ring-ink-200 hover:bg-ink-50"}`}>
              <input type="radio" name="format" value={f.id} checked={format === f.id} onChange={() => setFormat(f.id)} className="sr-only" />
              <span className="block text-sm font-semibold text-ink-900">{f.label}</span>
              <span className="mt-0.5 block text-xs text-ink-500">{f.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {format !== "svg" && (
        <label className="mt-5 block text-sm font-medium text-ink-700">
          <span className="flex justify-between">
            اندازه <span className="font-normal tabular-nums text-ink-500">{Math.round(state.width * scale)} × {Math.round(state.height * scale)} پیکسل</span>
          </span>
          <input type="range" dir="ltr" min={0.5} max={maxScale} step={0.5} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="mt-2 w-full accent-brand-600" aria-label="مقیاس خروجی" />
        </label>
      )}
      {format === "jpeg" && (
        <label className="mt-4 block text-sm font-medium text-ink-700">
          <span className="flex justify-between">
            کیفیت <span className="font-normal tabular-nums text-ink-500">{Math.round(quality * 100)}%</span>
          </span>
          <input type="range" dir="ltr" min={0.4} max={1} step={0.05} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="mt-2 w-full accent-brand-600" aria-label="کیفیت JPEG" />
        </label>
      )}
      {format === "png" && (
        <label className="mt-4 flex items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="accent-brand-600" />
          پس‌زمینهٔ شفاف
        </label>
      )}
      {state.pages.length > 1 && (
        <label className="mt-4 block text-sm font-medium text-ink-700">
          صفحه‌ها
          <select value={which} onChange={(e) => setWhich(e.target.value as "all" | "current")} className="mt-1.5 h-10 w-full rounded-lg border border-ink-200 bg-white px-3 text-sm font-normal">
            <option value="all">همهٔ صفحه‌ها ({state.pages.length})</option>
            <option value="current">صفحهٔ فعلی ({state.activePage + 1})</option>
          </select>
        </label>
      )}
      {open && <HealthReport currentOnly={which === "current"} scale={format === "svg" ? 1 : scale} transparent={transparent && format === "png"} onReadyChange={setHealthReady} />}
      <Button className="mt-6 w-full" size="lg" onClick={run} disabled={busy || !healthReady}>
        {busy && <Spinner />} دانلود
      </Button>
      <Button
        className="mt-2 w-full"
        variant="secondary"
        onClick={async () => {
          setBusy(true);
          try {
            await exportPortableProject(engine.toDoc(), title);
            notify("دانلود پروژهٔ قابل‌ویرایش شروع شد");
            onClose();
          } catch (err) {
            notify(err instanceof Error ? err.message : "خروجی پروژه آماده نشد", "error");
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
      >
        {busy && <Spinner />} دانلود پروژهٔ قابل‌ویرایش پوسترساز (.postermaker)
      </Button>
    </Dialog>
  );
}

export function ShareDialog({ open, onClose, initialToken, hasPosterFields, responsivePoster, posterPresentation, publicPublishing, publishRevision }: {
  open: boolean;
  onClose: () => void;
  initialToken: string | null;
  hasPosterFields: boolean;
  responsivePoster: boolean;
  posterPresentation: boolean;
  publicPublishing?: boolean;
  publishRevision: () => Promise<number>;
}) {
  const { designId, notify } = useEditor();
  const [token, setToken] = useState<string | null>(initialToken);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publicUrl, setPublicUrl] = useState("");
  const [publicStatus, setPublicStatus] = useState("");
  const [publicError, setPublicError] = useState("");
  const publishKey = "postermaker.pages." + designId;
  useEffect(() => {
    if (!publicPublishing || !open) return;
    try { setPublicUrl(window.localStorage.getItem(publishKey) ?? ""); } catch { /* Optional storage. */ }
  }, [open, publicPublishing, publishKey]);

  async function publish() {
    setPublishing(true);
    setPublicStatus("");
    setPublicError("");
    try {
      const revision = await publishRevision();
      const { url, changed } = await api<{ url: string; changed: boolean }>(
        "/api/designs/" + designId + "/publish", { method: "POST", json: { revision } },
      );
      setPublicUrl(url);
      setPublicStatus(changed ? "نسخهٔ پوستر به GitHub فرستاده شد. فعال شدن لینک ممکن است کمی طول بکشد." : "نسخهٔ منتشرشده به‌روز است.");
      try { window.localStorage.setItem(publishKey, url); } catch { /* Optional storage. */ }
    } catch (err) {
      setPublicError(err instanceof Error ? err.message : "پوستر منتشر نشد.");
    } finally { setPublishing(false); }
  }
  const url = token && typeof window !== "undefined" ? `${window.location.origin}/s/${token}` : "";

  async function enable() {
    setBusy(true);
    try {
      setToken((await api<{ token: string }>(`/api/designs/${designId}/share`, { method: "POST" })).token);
    } catch (err) {
      notify(err instanceof Error ? err.message : "پیوند ساخته نشد", "error");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      await api(`/api/designs/${designId}/share`, { method: "DELETE" });
      setToken(null);
      notify("پیوند غیرفعال شد.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "پیوند غیرفعال نشد", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="اشتراک‌گذاری">
      {token ? (
        <div>
          <p className="text-sm text-ink-500">{responsivePoster
            ? "این پیوند پوستر و تعامل‌های آن را در موبایل تمام‌صفحه باز می‌کند."
            : posterPresentation ? "این پیوند فقط خود پوستر و دکمه‌های روی آن را نمایش می‌دهد."
            : "افرادی که این پیوند را دارند می‌توانند طرح را ببینند و برای خودشان کپی بسازند."}</p>
          <div className="mt-4 flex gap-2">
            <Input readOnly value={url} aria-label="پیوند اشتراک‌گذاری" onFocus={(e) => e.target.select()} />
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "کپی شد" : "Copy"}
            </Button>
          </div>
          {hasPosterFields && (
            <label className="mt-4 block text-sm font-medium">
              پیوند فرم شرکت‌کنندگان
              <Input className="mt-1" readOnly value={`${url}/create`} onFocus={(event) => event.target.select()} />
            </label>
          )}
          <Button variant="ghost" className="mt-4 text-danger-600" onClick={disable} disabled={busy}>
            <Link2Off size={16} /> غیرفعال کردن پیوند
          </Button>
        </div>
      ) : (
        <div>
          <p className="text-sm text-ink-500">پیوند فقط برای مشاهده بساز. هر زمان خواستی می‌توانی آن را غیرفعال کنی.</p>
          <Button className="mt-5 w-full" onClick={enable} disabled={busy}>
            {busy ? <Spinner /> : <Link2 size={16} />} ساخت پیوند مشاهده
          </Button>
        </div>
      )}
      {publicPublishing && <section className="mt-5 space-y-3 border-t border-ink-200 pt-4" aria-label="انتشار عمومی">
        <h3 className="text-sm font-semibold">انتشار عمومی روی GitHub</h3>
        <p className="text-sm text-ink-500">هر پوستر لینک ثابت خودش را دارد. فقط با زدن این دکمه، نسخهٔ ذخیره‌شده برای همه عمومی می‌شود. تغییرات بعدی خودکار منتشر نمی‌شوند.</p>
        <Button type="button" disabled={publishing || busy} onClick={() => void publish()}>
          {publishing ? <Spinner /> : <Link2 size={16} />}
          {publishing ? "در حال انتشار…" : publicUrl ? "به‌روزرسانی نسخهٔ عمومی" : "انتشار عمومی پوستر"}
        </Button>
        {publicUrl && <div className="flex items-center gap-2">
          <Input readOnly dir="ltr" value={publicUrl} aria-label="لینک عمومی پوستر" onFocus={(event) => event.target.select()} />
          <a className="shrink-0 text-sm text-brand-700 underline" href={publicUrl} target="_blank" rel="noopener noreferrer">باز کردن</a>
        </div>}
        {publicStatus && <p role="status" className="text-sm text-ink-600">{publicStatus}</p>}
        {publicError && <p role="alert" className="text-sm text-danger-600">{publicError}</p>}
      </section>}
    </Dialog>
  );
}

export function ResizeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { engine, state } = useEditor();
  const [w, setW] = useState(String(state.width));
  const [h, setH] = useState(String(state.height));
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    // Reset the fields to the current size each time the dialog opens.
    setWasOpen(open);
    if (open) {
      setW(String(state.width));
      setH(String(state.height));
    }
  }
  const valid = [w, h].every((v) => Number.isInteger(Number(v)) && Number(v) >= MIN_DIMENSION && Number(v) <= MAX_DIMENSION);
  return (
    <Dialog open={open} onClose={onClose} title="تغییر اندازهٔ طرح">
      <p className="text-sm text-ink-500">یک اندازهٔ آماده انتخاب کن یا ابعاد دلخواهت را وارد کن. اندازهٔ محتوای همهٔ صفحه‌ها متناسب با بوم تغییر می‌کند و امکان بازگردانی داری.</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {SIZE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={async () => {
              await engine.resize(p.width, p.height);
              onClose();
            }}
            className={`rounded-full px-2.5 py-1 text-xs ${Number(w) === p.width && Number(h) === p.height ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="space-y-1.5 text-sm font-medium text-ink-700">
          عرض (پیکسل)
          <Input type="number" value={w} onChange={(e) => setW(e.target.value)} min={MIN_DIMENSION} max={MAX_DIMENSION} />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-ink-700">
          ارتفاع (پیکسل)
          <Input type="number" value={h} onChange={(e) => setH(e.target.value)} min={MIN_DIMENSION} max={MAX_DIMENSION} />
        </label>
      </div>
      {!valid && <p className="mt-2 text-sm text-danger-600">عدد صحیحی بین {MIN_DIMENSION} و {MAX_DIMENSION}.</p>}
      <Button
        className="mt-6 w-full"
        disabled={!valid}
        onClick={async () => {
          await engine.resize(Number(w), Number(h));
          onClose();
        }}
      >
        تغییر اندازه
      </Button>
    </Dialog>
  );
}

export const SHORTCUTS: [string, string][] = [
  ["بازگردانی / انجام دوباره", "Ctrl Z · Ctrl Shift Z (or Ctrl Y)"],
  ["کپی / برش / چسباندن", "Ctrl C · Ctrl X · Ctrl V"],
  ["ساخت کپی", "Ctrl D"],
  ["حذف", "Delete یا Backspace"],
  ["حذف صفحه (با انتخاب بندانگشتی در نوار پایین)", "Delete"],
  ["انتخاب همه / لغو انتخاب", "Ctrl A · Esc"],
  ["گروه‌بندی / باز کردن گروه", "Ctrl G · Ctrl Shift G"],
  ["قفل کردن / باز کردن قفل", "Ctrl Shift L"],
  ["یک لایه جلو / عقب", "Ctrl ] · Ctrl ["],
  ["جلوترین / عقب‌ترین لایه", "Ctrl Shift ] · Ctrl Shift ["],
  ["جابه‌جایی دقیق", "کلیدهای جهت‌دار (۲ پیکسل؛ Shift برای ۲۰ پیکسل)"],
  ["افزودن متن / مستطیل / دایره / خط", "T · R · C · L"],
  ["ضخیم / مورب / زیرخط (متن)", "Ctrl B · Ctrl I · Ctrl U"],
  ["بزرگ‌نمایی / کوچک‌نمایی / اندازهٔ صفحه", "Ctrl = · Ctrl - · Ctrl 0  (or Ctrl + scroll)"],
  ["حرکت بوم", "Space را نگه دار و بکش یا اسکرول کن"],
  ["ذخیره", "Ctrl S"],
  ["صفحهٔ قبلی / بعدی", "Page Up · Page Down"],
  ["نمایش میان‌برها", "?"],
];

const FOCUSED_SHORTCUTS:[string,string][]=[["ذخیره","Ctrl S"],["بازگردانی / انجام دوباره","Ctrl Z · Ctrl Y / Ctrl Shift Z"],["کپی / برش / چسباندن روی بوم","Ctrl C · Ctrl X · Ctrl V"],["ساخت کپی / انتخاب همه","Ctrl D · Ctrl A"],["ضخیم / مورب / زیرخط","Ctrl B · Ctrl I · Ctrl U"],["تراز چپ / وسط / راست / دوطرفه","Ctrl L · Ctrl E · Ctrl R · Ctrl J"],["اندازه فونت","Ctrl Shift < · Ctrl Shift >"],["قفل یا آزادکردن","Ctrl Shift L"],["گروه‌بندی / باز کردن گروه","Ctrl G · Ctrl Shift G"],["ترتیب لایه‌ها","Ctrl [ · Ctrl ]"],["جابجایی المان","Arrow keys · Shift + arrows"],["حذف / لغو انتخاب","Delete · Esc"],["صفحه قبلی / بعدی","Page Up · Page Down"],["نمایش میانبرها","?"]];
export function ShortcutsDialog({ open, onClose,focused=false }: { open: boolean; onClose: () => void; focused?:boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title="میان‌برهای صفحه‌کلید" width="max-w-lg">
      <dl className="divide-y divide-ink-100 text-sm">
        {(focused?FOCUSED_SHORTCUTS:SHORTCUTS).map(([action, keys]) => (
          <div key={action} className="flex justify-between gap-4 py-2">
            <dt className="text-ink-700">{action}</dt>
            <dd dir="auto" className="text-end font-mono text-xs text-ink-500">{keys}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink-400">در macOS به‌جای Ctrl از ⌘ استفاده کن.</p>
    </Dialog>
  );
}
