"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { canBindPosterField, POSTER_FIELD_LABELS } from "@/lib/design/poster-fields";
import { posterBindingIssue, useEditor } from "./editor-context";

export function PosterFieldBinding({ layerId, pageId, onClose, onManage }: {
  layerId: string;
  pageId?: string;
  onClose: () => void;
  onManage: () => void;
}) {
  const { engine, state, notify } = useEditor();
  const selection = state.selection;
  const currentId = selection?.posterFieldId ?? "";
  const variables = state.posterFields.filter((item) => item.showOnPoster && canBindPosterField(item.kind, selection?.type ?? ""));
  const [id, setId] = useState(variables.some((item) => item.id === currentId) ? currentId : "");
  const [showValue, setShowValue] = useState(Boolean(selection?.showValue));
  const [error, setError] = useState("");
  const variable = variables.find((item) => item.id === id);

  function bind(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = posterBindingIssue(engine.bindPosterField(layerId, id || null, showValue, pageId));
    if (issue) {
      setError(issue);
      return;
    }
    notify(id ? "متغیر به قاب متصل شد." : "اتصال متغیر حذف شد.");
    onClose();
  }

  return (
    <div className="w-56 space-y-3">
      <form className="space-y-2" onSubmit={bind}>
        <label className="block text-sm font-medium">متغیر قاب
          <select className="mt-1 block w-full rounded-lg border border-ink-200 bg-white p-2" dir="auto"
            value={id} onChange={(event) => { setId(event.target.value); setShowValue(false); setError(""); }}>
            <option value="">بدون متغیر</option>
            {variables.map((item) => <option key={item.id} value={item.id}>{item.label} · {POSTER_FIELD_LABELS[item.kind]}</option>)}
          </select>
        </label>
        {variable && variable.kind !== "button" && <label className="block text-sm">نقش این قاب
          <select className="mt-1 block w-full rounded-lg border border-ink-200 bg-white p-2" value={showValue ? "output" : "input"}
            onChange={(event) => setShowValue(event.target.value === "output")}>
            <option value="input">گرفتن پاسخ مخاطب</option><option value="output">نمایش پاسخ مخاطب</option>
          </select>
        </label>}
        {!variables.length && <p className="text-xs text-ink-600">برای اتصال، یک متغیر قالب با گزینهٔ «نمایش روی پوستر» تعریف کن.</p>}
        {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
        <Button type="submit" className="w-full" size="sm" disabled={!id && !currentId}>ذخیرهٔ اتصال</Button>
      </form>
      <Button className="w-full" size="sm" variant="ghost" onClick={() => { onClose(); onManage(); }}>تعریف متغیرها</Button>
    </div>
  );
}
