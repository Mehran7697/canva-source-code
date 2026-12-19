"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canBindPosterField, POSTER_FIELD_LABELS } from "@/lib/design/poster-fields";
import { templateFields } from "@/lib/design/csv";
import { posterBindingIssue, useEditor } from "./editor-context";
import { TEXT_PRESETS } from "./elements";
import { PosterFieldSettings } from "./poster-field-settings";

export function VariablesPanel({ onOpenBulk }: { onOpenBulk: () => void }) {
  const { engine, state, notify } = useEditor();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const field = name.trim();
  const frame = state.selection;
  const variables = frame ? state.posterFields.filter((item) =>
    item.showOnPoster && canBindPosterField(item.kind, frame.type)) : [];
  const selectedVariable = variables.find((item) => item.id === frame?.posterFieldId);
  const buttons = state.posterFields.filter((item) => item.kind === "button");

  function bind(id: string, showValue = false) {
    if (!frame?.layerId) return;
    const issue = posterBindingIssue(engine.bindPosterField(frame.layerId, id || null, showValue, state.pages[state.activePage]?.id));
    if (issue) notify(issue, "error");
  }

  // Revision invalidates the snapshot when any page in the design changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fields = useMemo(() => templateFields(engine.toDoc()), [engine, state.revision]);

  async function addVariable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!field || adding) return;
    if (/[{}\r\n]/.test(field)) {
      setError("نام را بدون آکولاد و در یک خط وارد کن.");
      return;
    }

    setAdding(true);
    setError("");
    try {
      const layer = TEXT_PRESETS[2].build(state.width, state.height);
      await engine.addSerialized([{ ...layer, name: field, text: `{{${field}}}` }]);
      setName("");
    } catch (error) {
      notify(error instanceof Error ? error.message : "متغیر اضافه نشد", "error");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <section className="space-y-2 rounded-xl border border-ink-200 p-3">
        <h3 className="font-semibold">نمایش لینک پوستر</h3>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={state.posterLayout === "responsive"}
            onChange={(event) => engine.setResponsivePoster(event.target.checked)} />
          پوستر تمام‌صفحه در موبایل
        </label>
        <p className="text-xs leading-relaxed text-ink-600">
          چیدمان متغیرها، نوشته‌ها و دکمه‌ها با اندازهٔ گوشی تنظیم می‌شود. فایل دانلودی تغییر نمی‌کند.
        </p>
      </section>
      <section className="space-y-2 rounded-xl border border-ink-200 p-3">
        <h3 className="font-semibold">قاب‌ها و دکمه‌های آماده</h3>
        <div className="grid grid-cols-2 gap-2">
          {([["next", "دکمهٔ بعدی"], ["previous", "دکمهٔ قبلی"], ["download", "دکمهٔ دانلود"], ["share", "دکمهٔ اشتراک‌گذاری"], ["invite", "دکمهٔ دعوت"]] as const)
            .map(([target, title]) => <Button key={target} type="button" variant="secondary" size="sm"
              onClick={() => { if (!engine.addPosterPreset(target)) notify("دکمه اضافه نشد.", "error"); }}>{title}</Button>)}
          <Button type="button" variant="secondary" size="sm"
            onClick={() => { if (!engine.addPosterPhotoFrame()) notify("قاب عکس اضافه نشد.", "error"); }}>قاب آپلود عکس</Button>
        </div>
      </section>
      <PosterFieldSettings />
      <section className="space-y-3 rounded-xl border border-ink-200 p-3">
        <h3 className="font-semibold">اتصال به قاب انتخاب‌شده</h3>
        {frame?.layerId && !frame.isMulti && !frame.locked ? <>
          <label className="block">متغیر قاب
            <select className="mt-1 w-full rounded-lg border p-2" value={selectedVariable?.id ?? ""}
              onChange={(event) => bind(event.target.value)} disabled={!variables.length}>
              <option value="">{variables.length ? "بدون متغیر" : "اول یک متغیر قالب تعریف کن"}</option>
              {variables.map((item) => <option key={item.id} value={item.id}>{item.label} · {POSTER_FIELD_LABELS[item.kind]}</option>)}
            </select>
          </label>
          {selectedVariable && selectedVariable.kind !== "button" && <label className="block">نقش این قاب
            <select className="mt-1 w-full rounded-lg border p-2" value={frame.showValue ? "output" : "input"}
              onChange={(event) => bind(selectedVariable.id, event.target.value === "output")}>
              <option value="input">گرفتن پاسخ مخاطب</option>
              <option value="output">نمایش پاسخ مخاطب</option>
            </select>
          </label>}
          {selectedVariable?.kind === "button" && selectedVariable.button && <label className="flex items-center justify-between gap-2">
            رنگ پس‌زمینهٔ دکمه
            <input type="color" value={frame.fill ?? selectedVariable.button.color} className="h-8 w-12 cursor-pointer"
              onChange={(event) => {
                if (!selectedVariable.button) return;
                engine.savePosterField({ ...selectedVariable, button: { ...selectedVariable.button, color: event.target.value } });
              }} />
          </label>}
          {frame.clickTarget && !selectedVariable && <details className="text-xs">
            <summary className="cursor-pointer">تنظیم دکمهٔ قدیمی</summary>
            <select aria-label="عملکرد دکمهٔ قدیمی" className="mt-1 w-full rounded-lg border p-2" value={frame.clickTarget}
              onChange={(event) => engine.setInteraction(event.target.value, Boolean(frame.checkInputs))}>
              <option value="">بدون عملکرد</option>
              <option value="next">صفحهٔ بعد</option>
              <option value="previous">صفحهٔ قبل</option>
              {state.pages.map((page, index) => <option key={page.id} value={page.id}>{page.name || `صفحهٔ ${(index + 1).toLocaleString("fa-IR")}`}</option>)}
            </select>
            <label className="mt-1 flex items-center gap-2"><input type="checkbox" checked={Boolean(frame.checkInputs)}
              onChange={(event) => engine.setInteraction(frame.clickTarget!, event.target.checked)} /> بررسی ورودی‌ها</label>
          </details>}
        </> : <p className="text-xs text-ink-600">{frame?.isMulti ? "فقط یک عنصر انتخاب کن." : frame?.locked ? "این عنصر قفل است. قفل آن را در بخش «لایه‌ها» باز کن." : "یک عنصر روی بوم انتخاب کن."}</p>}
        {buttons.length > 0 && <div className="grid gap-2 border-t border-ink-100 pt-2">
          {buttons.map((item) => <Button key={item.id} type="button" variant="secondary" size="sm"
            onClick={() => { if (!engine.addPosterButton(item.id)) notify("قاب دکمه اضافه نشد.", "error"); }}>
            افزودن قاب دکمه: {item.label}
          </Button>)}
        </div>}
      </section>
      <details className="space-y-3 border-t border-ink-200 pt-3">
        <summary className="cursor-pointer font-medium">متغیرهای ساخت گروهی (CSV)</summary>
      <p className="text-xs text-ink-600">این متغیرها فقط برای فایل CSV هستند. برای اتصال به قالب، از «تعریف متغیر قالب» استفاده کن.</p>
      <form className="space-y-2" onSubmit={addVariable}>
        <label className="block font-medium text-ink-700">
          نام متغیر
          <Input
            className="mt-1"
            dir="auto"
            placeholder="student_name"
            value={name}
            disabled={adding}
            aria-invalid={Boolean(error)}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
          />
        </label>
        {error && <p role="alert" className="text-danger-600">{error}</p>}
        <Button type="submit" className="w-full" disabled={!field || adding}>افزودن به بوم</Button>
      </form>

      {fields.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-medium text-ink-700">متغیرهای این طرح</h3>
          <ul className="space-y-1">
            {fields.map((field) => (
              <li key={field} className="break-all rounded-lg bg-ink-50 px-3 py-2 text-ink-700">
                <code><bdi>{`{{${field}}}`}</bdi></code>
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="w-full" onClick={onOpenBulk}>در بخش «ساخت گروهی» یک فایل CSV متصل کن</Button>
        </div>
      )}
      </details>
    </div>
  );
}
