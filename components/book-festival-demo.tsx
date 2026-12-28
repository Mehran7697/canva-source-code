"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, FileJson, RotateCcw } from "lucide-react";
import { createFestivalEditorDocument, FESTIVAL_QUESTIONS, makeFestivalResult, type FestivalChoices } from "@/lib/design/book-festival";
import { formatNumber } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

function ResultImage({ result }: { result: NonNullable<ReturnType<typeof makeFestivalResult>> }) {
  const [preview, setPreview] = useState<{ png: string; json: string } | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let png: string | undefined;
    let json: string | undefined;
    void import("@/components/editor/export")
      .then(({ renderPosterPngFile }) => renderPosterPngFile(result.doc, { exactPixels: true }))
      .then((file) => {
        if (cancelled) return;
        png = URL.createObjectURL(file);
        json = URL.createObjectURL(new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" }));
        setPreview({ png, json });
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => {
      cancelled = true;
      if (png) URL.revokeObjectURL(png);
      if (json) URL.revokeObjectURL(json);
    };
  }, [result, attempt]);

  if (error) return (
    <div role="alert" className="space-y-3 rounded-2xl bg-brand-50 p-5 text-ink-900">
      <p>تصویر آماده نشد. انتخاب‌ها هنوز سر جاشون هستن.</p>
      <Button variant="secondary" onClick={() => { setError(false); setAttempt((value) => value + 1); }}>تلاش دوباره</Button>
    </div>
  );
  if (!preview) return <p role="status" className="grid min-h-56 place-content-center rounded-2xl bg-brand-50 text-ink-700">در حال آماده‌سازی تصویر…</p>;
  return (
    <div className="min-w-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- same local PNG blob is previewed and downloaded */}
      <img src={preview.png} alt="پیش‌نمایش پوستر جشنوارهٔ کتاب" width={900} height={1200} className="mx-auto h-auto max-h-[60vh] w-auto max-w-full rounded-xl object-contain shadow-sm ring-1 ring-brand-200" />
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <a href={preview.png} download={`book-festival-${result.data.result_id}.png`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white hover:bg-brand-600">
          <Download size={17} /> دانلود پوستر
        </a>
        <a href={preview.json} download={`book-festival-${result.data.result_id}.json`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100">
          <FileJson size={16} /> دانلود دادهٔ نتیجه (JSON)
        </a>
      </div>
    </div>
  );
}

export function BookFestivalDemo() {
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<FestivalChoices>({});
  const [result, setResult] = useState<ReturnType<typeof makeFestivalResult>>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const done = step === FESTIVAL_QUESTIONS.length && result !== null;
  const question = FESTIVAL_QUESTIONS[Math.min(step, FESTIVAL_QUESTIONS.length - 1)];
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [step]);

  async function openEditor() {
    if (creating) return;
    setCreating(true);
    setCreateError("");
    try {
      const { design } = await api<{ design: { id: string } }>("/api/designs", {
        method: "POST",
        json: { title: "جشنوارهٔ کتاب · نمونهٔ ۲۴ نتیجه", doc: createFestivalEditorDocument() },
      });
      window.location.assign(`/design/${design.id}`);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "طرح قابل‌ویرایش ساخته نشد.");
      setCreating(false);
    }
  }

  function go(nextStep: number) {
    moved.current = true;
    setStep(nextStep);
  }

  function advance() {
    if (!choices[question.id]) return;
    if (step < FESTIVAL_QUESTIONS.length - 1) {
      go(step + 1);
    } else {
      const match = makeFestivalResult(choices);
      if (match) { setResult(match); go(FESTIVAL_QUESTIONS.length); }
    }
  }

  return (
    <main className="min-h-dvh bg-[#f7f3ff] px-4 py-6 text-ink-900 sm:px-7 sm:py-9" dir="rtl">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard#templates" className="mb-5 inline-flex min-h-9 items-center gap-2 rounded-lg text-sm font-semibold text-brand-700 hover:underline">
          <ArrowRight size={17} /> بازگشت به قالب‌ها
        </Link>
        <div className="mb-4 sm:float-left"><Button variant="secondary" disabled={creating} onClick={() => void openEditor()}>{creating ? "در حال ساخت طرح…" : "باز کردن نمونه در ویرایشگر"}</Button>{createError && <p role="alert" className="mt-2 text-sm text-danger-600">{createError}</p>}</div>
        <header className="mb-5 flex items-center gap-3 sm:gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white sm:size-14"><BookOpen size={24} /></span>
          <div>
            <p className="text-xs font-semibold text-brand-700">نمونهٔ پوستر تعاملی</p>
            <h1 className="mt-1 text-xl font-extrabold sm:text-3xl">پوستر جشنوارهٔ کتاب خودت رو بساز</h1>
          </div>
        </header>

        <div className={`grid gap-4 ${done ? "md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : "md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]"}`}>
          <section aria-labelledby="festival-step" className="rounded-3xl border border-brand-200 bg-white p-5 shadow-sm sm:p-8">
            <p className="text-xs font-bold text-brand-700">{done ? `نتیجهٔ ${formatNumber(result.order)} از ۲۴` : `انتخاب ${formatNumber(step + 1)} از ۴`}</p>
            <h2 id="festival-step" tabIndex={-1} ref={heading} className="mt-2 text-lg font-bold focus:outline-none sm:text-2xl">
              {done ? "پوسترت آماده‌ست!" : question.title}
            </h2>
            {done ? (
              <>
                <p className="mt-3 text-sm leading-7 text-ink-700">همون تصویری که سمت نتیجه می‌بینی، دانلود می‌شه. بدون دکمه‌ها و گزینه‌های روی صفحه.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button onClick={() => go(0)}><ArrowRight size={16} /> تغییر انتخاب‌ها</Button>
                  <Button variant="secondary" onClick={() => { setChoices({}); setResult(null); go(0); }}><RotateCcw size={16} /> شروع دوباره</Button>
                </div>
              </>
            ) : (
              <>
                <fieldset aria-labelledby="festival-step" className="mt-5 grid gap-2 sm:grid-cols-2">
                  {question.options.map((option, i) => {
                    const selected = choices[question.id] === option.id;
                    return (
                      <label key={option.id} className={`flex min-w-0 cursor-pointer items-start gap-2.5 rounded-2xl border px-3 py-3.5 focus-within:ring-2 focus-within:ring-brand-600 ${selected ? "border-brand-600 bg-brand-50" : "border-ink-200 hover:border-brand-500 hover:bg-brand-50"}`}>
                        <input type="radio" name={question.id} value={option.id} checked={selected} onChange={() => setChoices((prev) => ({ ...prev, [question.id]: option.id }))} className="mt-1 size-4 shrink-0 accent-brand-700" />
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 text-sm font-bold">
                            {question.id === "color" && <span aria-hidden="true" className={`size-3 rounded-full ${i === 0 ? "bg-[#6d31bc]" : "bg-[#147152]"}`} />}
                            {option.label}
                          </span>
                          <span className="mt-1 block text-xs text-ink-700">{option.hint}</span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <div className="mt-5 flex flex-wrap gap-2">
                  {step > 0 && <Button variant="secondary" onClick={() => go(step - 1)}><ArrowRight size={16} /> قبلی</Button>}
                  <Button disabled={!choices[question.id]} onClick={advance}>{step === 3 ? "ساخت پوستر" : "بعدی"} <ArrowLeft size={16} /></Button>
                </div>
              </>
            )}

            <ol aria-label="خلاصهٔ انتخاب‌ها" className="mt-6 grid grid-cols-2 gap-2 border-t border-ink-200 pt-4 sm:grid-cols-4 md:grid-cols-2">
              {FESTIVAL_QUESTIONS.map((item, index) => {
                const answer = item.options.find((option) => option.id === choices[item.id]);
                return <li key={item.id} aria-current={!done && index === step ? "step" : undefined} className={`rounded-xl px-2.5 py-2 text-xs ${!done && index === step ? "bg-brand-100 text-brand-700" : "bg-ink-50 text-ink-700"}`}>
                  <span className="flex items-center gap-1 font-bold">{answer && <Check size={12} aria-hidden="true" />}{item.label}</span>
                  <span className="mt-1 block">{answer?.label ?? "انتخاب نشده"}</span>
                </li>;
              })}
            </ol>
          </section>

          <aside className="rounded-3xl border border-brand-200 bg-white p-4 shadow-sm sm:p-6">
            {done ? <ResultImage key={result.data.result_id} result={result} /> : (
              <div className="flex min-h-32 flex-col items-start justify-center rounded-2xl bg-brand-50 p-5 sm:min-h-56">
                <BookOpen size={25} className="mb-3 text-brand-700" aria-hidden="true" />
                <h2 className="text-base font-bold">۴ انتخاب، ۲۴ پوستر ممکن</h2>
                <p className="mt-2 text-sm leading-7 text-ink-700">از روی انتخاب‌های تو فقط یک پوستر ساخته می‌شه. لازم نیست اسم یا اطلاعات شخصی وارد کنی.</p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
