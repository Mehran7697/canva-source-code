"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { POSTER_FIELD_LABELS, POSTER_TEXT_FORMATS } from "@/lib/design/poster-fields";
import { MAX_POSTER_FIELDS, posterFieldSchema, type PosterField } from "@/lib/design/types";
import { isPosterButtonAction, isPosterUtilityAction, POSTER_BUTTON_ACTIONS } from "@/lib/design/navigation";
import { useEditor } from "./editor-context";

export function PosterFieldSettings() {
  const { engine, state } = useEditor();
  const [editing, setEditing] = useState<PosterField | null>(null);
  const fields = state.posterFields;
  const field = fields.find((field) => field.id === editing?.id);
  return (
    <section className="space-y-3">
      <h3 className="font-medium text-ink-900">تعریف متغیر قالب</h3>
      <p className="text-xs leading-relaxed text-ink-600">نام و قالب متغیر را مشخص کن، بعد یک عنصر روی بوم انتخاب کن و از «متغیر قاب» آن را وصل کن.</p>
      {fields.length > 0 && (
        <ul className="space-y-1">
          {fields.map((field) => (
            <li key={field.id}>
              <button type="button" className="flex w-full items-center justify-between gap-2 rounded-lg bg-ink-50 px-3 py-2 text-start hover:bg-ink-100"
                onClick={() => setEditing(field)}>
                <span className="min-w-0 break-words" dir="auto">{field.label}</span>
                <span className="shrink-0 text-xs text-ink-500">{POSTER_FIELD_LABELS[field.kind]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <FieldEditor key={field?.id ?? "new"} initial={field} atLimit={fields.length >= MAX_POSTER_FIELDS}
        onSave={(field) => { engine.savePosterField(field); setEditing(null); }}
        onCancel={() => setEditing(null)}
        onRemove={(id) => { engine.removePosterField(id); setEditing(null); }} />
    </section>
  );
}

export function FieldEditor({ initial, atLimit, onSave, onCancel, onRemove, connectAs }: {
  initial?: PosterField;
  atLimit: boolean;
  onSave: (field: PosterField) => void | boolean;
  connectAs?: "text" | "photo";
  onCancel?: () => void;
  onRemove?: (id: string) => void;
}) {
  const { state } = useEditor();
  const [label, setLabel] = useState(initial?.label ?? "");
  const [kind, setKind] = useState<PosterField["kind"]>(initial?.kind ?? connectAs ?? "text");
  const [options, setOptions] = useState(initial?.options.join("\n") ?? "");
  const [choiceView, setChoiceView] = useState<PosterField["choiceView"]>(initial?.choiceView);
  const [required, setRequired] = useState(initial?.required ?? false);
  const [showOnPoster, setShowOnPoster] = useState(initial?.showOnPoster ?? true);
  const [error, setError] = useState("");
  const [caption, setCaption] = useState(initial?.button?.caption ?? "");
  const [target, setTarget] = useState(initial?.button?.target ?? "next");
  const [validate, setValidate] = useState(initial?.button?.validate ?? true);
  const [color, setColor] = useState(initial?.button?.color ?? "#FFDC76");
  const [ink, setInk] = useState(initial?.button?.ink ?? "#25123A");
  const [textFormat, setTextFormat] = useState<PosterField["textFormat"]>(initial?.textFormat);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.posterFields.some((item) => item.id !== initial?.id && item.label.trim().toLowerCase() === label.trim().toLowerCase())) {
      setError("این نام قبلاً برای یک متغیر استفاده شده.");
      return;
    }
    if (kind === "button" && !isPosterButtonAction(target) && !state.pages.some((page) => page.id === target)) {
      setError("برای دکمه یک صفحهٔ موجود انتخاب کن.");
      return;
    }
    const parsed = posterFieldSchema.safeParse({
      id: initial?.id ?? crypto.randomUUID(),
      label,
      kind,
      options: kind === "choice" ? [...new Set(options.split("\n").map((option) => option.trim()).filter(Boolean))] : [],
      required: kind === "button" ? false : required,
      showOnPoster: kind === "button" || connectAs ? true : showOnPoster,
      ...(kind === "button" ? { button: { caption, target, validate: isPosterUtilityAction(target) ? target !== "invite" : validate, color, ink } } : {}),
      ...(kind === "text" && textFormat ? { textFormat } : {}),
      ...(kind === "choice" && choiceView ? { choiceView } : {}),
    });
    if ((!initial && atLimit) || !parsed.success) {
      setError(!initial && atLimit ? `A form can have up to ${MAX_POSTER_FIELDS} fields.` : "عنوان و گزینه‌ها را بررسی کن. فیلد انتخابی حداقل دو گزینه و نمایش کارتی حداکثر هشت گزینه می‌پذیرد.");
      return;
    }
    if (onSave(parsed.data) === false) {
      setError("فیلد متصل نشد. لایه‌ای بدون قفل انتخاب کن و دوباره امتحان کن.");
      return;
    }
    setError("");
    if (!initial) {
      setLabel("");
      setOptions("");
      setCaption("");
    }
  }

  return (
    <form className="space-y-2 rounded-lg border border-ink-200 p-3" onSubmit={save}>
      <label className="block">
        نام متغیر
        <Input className="mt-1" required maxLength={80} dir="auto" value={label} onChange={(event) => setLabel(event.target.value)} />
      </label>
      {!connectAs && <label className="block">
        قالب متغیر
        <select className="mt-1 block h-9 w-full rounded-lg border border-ink-200 bg-white px-2" value={kind} disabled={Boolean(initial)}
          onChange={(event) => {
            const next = event.target.value as PosterField["kind"];
            setKind(next);
            setShowOnPoster(next !== "nationalId" && next !== "mobile");
          }}>
          {Object.entries(POSTER_FIELD_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
      {kind === "text" && <label className="block">محدودیت ورودی
        <select className="mt-1 block w-full rounded-lg border border-ink-200 bg-white p-2" value={textFormat ?? ""}
          onChange={(event) => setTextFormat((event.target.value || undefined) as PosterField["textFormat"])}>
          <option value="">بدون محدودیت</option>
          {Object.entries(POSTER_TEXT_FORMATS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>}
      {kind === "choice" && (<>
        <label className="block">شیوهٔ نمایش گزینه‌ها
          <select className="mt-1 block w-full rounded-lg border border-ink-200 bg-white p-2" value={choiceView ?? ""}
            onChange={(event) => setChoiceView((event.target.value || undefined) as PosterField["choiceView"])}>
            <option value="">منوی کشویی</option>
            <option value="cards">گزینه‌های نمایان، یک پاسخ</option>
            <option value="checkboxes">گزینه‌های تیک‌دار، چند پاسخ</option>
          </select>
        </label>
        <label className="block">
          هر گزینه در یک خط
          <textarea className="mt-1 block w-full rounded-lg border border-ink-200 p-2" rows={3} dir="auto" required value={options} onChange={(event) => setOptions(event.target.value)} />
        </label>
      </>)}
      {kind === "button" ? <>
        <label className="block">متن روی دکمه
          <Input className="mt-1" required maxLength={64} dir="auto" placeholder="مثلاً شروع ماجرا"
            value={caption} onChange={(event) => setCaption(event.target.value)} />
        </label>
        <label className="block">عملکرد
          <select className="mt-1 block w-full rounded-lg border border-ink-200 bg-white p-2" value={target}
            onChange={(event) => setTarget(event.target.value)}>
            {POSTER_BUTTON_ACTIONS.map(([action, label]) => <option key={action} value={action}>{label}</option>)}
            {!isPosterButtonAction(target) && !state.pages.some((page) => page.id === target) &&
              <option value={target} disabled>صفحهٔ حذف‌شده</option>}
            {state.pages.map((page, index) => <option key={page.id} value={page.id}>{page.name || `صفحهٔ ${(index + 1).toLocaleString("fa-IR")}`}</option>)}
          </select>
        </label>
        {!isPosterUtilityAction(target) && <label className="flex items-center gap-2">
          <input type="checkbox" checked={validate} onChange={(event) => setValidate(event.target.checked)} />
          بررسی ورودی‌ها پیش از حرکت
        </label>}
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-1"><input aria-label="رنگ پس‌زمینهٔ دکمه" type="color" value={color}
            onChange={(event) => setColor(event.target.value)} /> رنگ پس‌زمینهٔ دکمه</label>
          <label className="flex items-center gap-1"><input aria-label="رنگ نوشته" type="color" value={ink}
            onChange={(event) => setInk(event.target.value)} /> رنگ نوشته</label>
        </div>
        <div className="rounded-xl px-3 py-2 text-center font-bold" style={{ backgroundColor: color, color: ink }}>
          {caption || "متن دکمه"}
        </div>
      </> : <>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />
        الزامی
      </label>
      {!connectAs && <label className="flex items-center gap-2">
        <input type="checkbox" checked={showOnPoster} onChange={(event) => setShowOnPoster(event.target.checked)} />
        نمایش روی پوستر
      </label>}
      </>}
      <Button type="submit" className="w-full" disabled={!initial && atLimit}>
        {connectAs ? "ساخت و اتصال" : initial ? "ذخیرهٔ متغیر" : "افزودن متغیر"}
      </Button>
      {initial && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={onCancel}>انصراف</Button>
          <Button size="sm" variant="ghost" className="text-danger-600" onClick={() => onRemove?.(initial.id)}>حذف متغیر</Button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
    </form>
  );
}
