"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import type { EventScope } from "@/lib/server/panel-access";
import { studioAction, studioField, studioPanel, studioPrimary } from "./workspace-style";
import { SettingsFrame } from "./settings-frame";

const field = `${studioField} flex-1 basis-44`;

export function SettingsWorkspaces({ initial }: { initial: EventScope[] }) {
  const [spaces, setSpaces] = useState(initial);
  const [draft, setDraft] = useState("");
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function save(event: FormEvent<HTMLFormElement>, existing?: EventScope) {
    event.preventDefault();
    const name = (existing ? edit?.name : draft)?.trim();
    if (!name) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { workspace } = await api<{ workspace: EventScope }>(existing ? `/api/settings/workspaces/${existing.id}` : "/api/workspaces", {
        method: existing ? "PATCH" : "POST", json: { name },
      });
      setSpaces(prev => existing ? prev.map(item => item.id === workspace.id ? workspace : item) : [...prev, workspace]);
      if (existing) setEdit(null); else setDraft("");
      setNotice(existing ? "نام فضای کاری تغییر کرد." : "فضای کاری ساخته شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تغییر ذخیره نشد.");
    } finally { setBusy(false); }
  }

  return <SettingsFrame current="workspaces" title="فضاهای کاری" description="برای هر رویداد یک فضای کاری بساز و دسترسی تیم را جداگانه مدیریت کن.">
    {error && <p role="alert" className="rounded-xl bg-rose-950 p-3 text-sm">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-950 p-3 text-sm">{notice}</p>}
    <section className={studioPanel}>
      <h2 className="mb-3 text-lg font-bold">فضای کاری جدید</h2>
      <form className="flex flex-wrap gap-2" onSubmit={event => void save(event)}>
        <input aria-label="نام فضای کاری جدید" className={field} required maxLength={80} value={draft} onChange={event => setDraft(event.target.value)} />
        <button type="submit" disabled={busy || !draft.trim()} className={studioPrimary}>ساخت فضای کاری</button>
      </form>
    </section>
    <section className={studioPanel}>
      <h2 className="mb-3 text-lg font-bold">فضاهای کاری موجود</h2>
      {!spaces.length && <p className="text-sm text-[#ccc4d5]">هنوز فضای کاری تیمی نساخته‌ای.</p>}
      <ul className="divide-y divide-white/10">{spaces.map(space => <li key={space.id} className="py-3">
        {edit?.id === space.id
          ? <form className="flex flex-wrap gap-2" onSubmit={event => void save(event, space)}>
            <input aria-label="نام جدید فضای کاری" className={field} required maxLength={80} value={edit.name} onChange={event => setEdit({ id: space.id, name: event.target.value })} />
            <button type="submit" disabled={busy || !edit.name.trim() || edit.name.trim() === space.name} className={studioPrimary}>ذخیره</button>
            <button type="button" disabled={busy} onClick={() => setEdit(null)} className="rounded-lg px-3 py-2 text-sm">انصراف</button>
          </form>
          : <div className="flex flex-wrap items-center justify-between gap-2"><strong>{space.name}</strong><button type="button" disabled={busy} onClick={() => setEdit(space)} aria-label={`تغییر نام ${space.name}`} className={`${studioAction} disabled:opacity-50`}>تغییر نام</button></div>}
      </li>)}</ul>
      <Link href="/dashboard/settings/access" className="mt-4 inline-block text-sm text-violet-300 hover:underline">مدیریت سطح دسترسی فضاها</Link>
    </section>
  </SettingsFrame>;
}
