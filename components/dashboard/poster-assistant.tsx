"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { draftToPoster, fromStarter, type PosterDraft } from "@/lib/design/poster-draft";
import type { DesignDoc } from "@/lib/design/types";
import { DesignPreview } from "@/components/design-preview";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function PosterAssistant({ open, onClose, onCreate, creating }: {
  open: boolean; onClose: () => void; onCreate: (title: string, doc: DesignDoc) => Promise<void>; creating: boolean;
}) {
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState<PosterDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"local" | "template">("template");
  const [error, setError] = useState("");
  const doc = draft ? draftToPoster(draft) : null;

  async function generate() {
    setLoading(true); setError(""); setDraft(null);
    try {
      const result = await api<{ draft: PosterDraft }>("/api/ai/poster-draft", { method: "POST", json: { topic: topic.trim() } });
      setSource("local"); setDraft(result.draft);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "پیشنهاد ساخته نشد."); }
    finally { setLoading(false); }
  }

  return <Dialog open={open} onClose={onClose} title="دستیار هوش مصنوعی">
    <div className="space-y-4 text-sm">
      <p className="text-ink-600">از یک موضوع، پیش‌نویس پوستر آموزشی بساز. مدل هوش مصنوعی فقط روی همین رایانه اجرا می‌شود.</p>
      <label className="block font-medium">موضوع پوستر
        <textarea value={topic} disabled={loading} onChange={(event) => { setTopic(event.target.value); setDraft(null); setError(""); }}
          maxLength={120} rows={2} placeholder="مثلاً: چرخهٔ آب برای کلاس پنجم" className="mt-2 block w-full rounded-lg border border-ink-200 p-3" />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={loading || topic.trim().length < 3} onClick={() => void generate()}><Sparkles size={16} />{loading ? "در حال ساخت…" : "پیشنهاد با مدل محلی"}</Button>
        <Button type="button" variant="secondary" disabled={loading || topic.trim().length < 3} onClick={() => { setError(""); setSource("template"); setDraft(fromStarter(topic)); }}>شروع با قالب آماده</Button>
      </div>
      {error && <p role="alert" className="text-danger-600">{error}</p>}
      {draft && doc && <div className="grid gap-3 rounded-xl border border-ink-200 p-3 sm:grid-cols-[100px_1fr]">
        <DesignPreview page={doc.pages[0]} width={doc.width} height={doc.height} alt="پیش‌نمایش پوستر" className="max-w-28 rounded-lg" />
        <div className="space-y-2">
          <p className="text-xs text-ink-500">{source === "local" ? "پیشنهاد مدل محلی" : "پیش‌نمایش قالب آماده • بدون هوش مصنوعی"}</p>
          <p className="font-semibold">{draft.headline}</p><p className="text-ink-600">{draft.subtitle}</p>
          <Button type="button" disabled={creating} onClick={() => { onClose(); void onCreate(draft.headline, doc); }}>باز کردن در ویرایشگر</Button>
        </div>
      </div>}
    </div>
  </Dialog>;
}
