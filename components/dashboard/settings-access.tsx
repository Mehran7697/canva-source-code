"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import type { EventGrant, EventRole, EventScope } from "@/lib/server/panel-access";
import type { PanelAccount } from "@/lib/server/panel-users";
import { studioAction, studioField, studioPanel, studioPrimary } from "./workspace-style";
import { SettingsFrame } from "./settings-frame";

const field = studioField;
const actions = `${studioAction} disabled:opacity-50`;
const roleLabel: Record<EventRole, string> = { editor: "ویرایشگر", viewer: "بینندهٔ گزارش" };

export function SettingsAccess({ accounts, events, initialGrants }: { accounts: PanelAccount[]; events: EventScope[]; initialGrants: EventGrant[] }) {
  const [grants, setGrants] = useState(initialGrants);
  const [userId, setUserId] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [role, setRole] = useState<EventRole>("editor");
  const [editing, setEditing] = useState<EventGrant | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save(targetUser: string, targetEvent: string, nextRole: EventRole | null) {
    if (busy) return false;
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await api<{ grants: EventGrant[] }>("/api/settings/access", {
        method: "PUT", json: { userId: targetUser, workspaceId: targetEvent, role: nextRole },
      });
      setGrants(result.grants);
      setNotice(nextRole ? "دسترسی این رویداد ذخیره شد." : "دسترسی به این رویداد برداشته شد.");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "سطح دسترسی ذخیره نشد.");
      return false;
    } finally { setBusy(false); }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing && userId && workspaceId) void save(userId, workspaceId, role);
  }

  return <SettingsFrame current="access" title="سطح دسترسی" description="نقش هر کاربر را برای فضای کاری یا رویداد موردنظر تعیین کن.">
      {error && <p role="alert" className="rounded-xl bg-rose-950 p-3 text-sm">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-950 p-3 text-sm">{notice}</p>}
      <section className={studioPanel}>
        <h2 className="text-lg font-bold">سطح دسترسی هر رویداد</h2>
        <dl className="mt-3 space-y-2 text-sm text-[#ddd4e7]">
          <div><dt className="inline font-bold">مالک: </dt><dd className="inline">مدیریت کاربران، مجوزها و انتشار.</dd></div>
          <div><dt className="inline font-bold">ویرایشگر: </dt><dd className="inline">ساخت و ویرایش در همان فضای کاری؛ بدون حذف یا انتشار عمومی.</dd></div>
          <div><dt className="inline font-bold">بینندهٔ گزارش: </dt><dd className="inline">فقط صفحهٔ گزارش همان رویداد؛ بدون دسترسی به طرح و ویرایشگر.</dd></div>
        </dl>
        {(!accounts.length || !events.length) && <p className="mt-4 text-sm text-violet-200">برای تعیین دسترسی، یک کاربر و یک فضای کاری لازم است. <Link className="underline" href={!accounts.length ? "/dashboard/settings/users" : "/dashboard/settings/workspaces"}>{!accounts.length ? "افزودن کاربر" : "ساخت فضای کاری"}</Link></p>}
        <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={submit}>
          <label className="block space-y-1"><span className="text-sm">کاربر</span><select className={field} required value={userId} onChange={e => setUserId(e.target.value)}><option value="">انتخاب کاربر</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name} · {a.email}</option>)}</select></label>
          <label className="block space-y-1"><span className="text-sm">فضای کاری / رویداد</span><select className={field} required value={workspaceId} onChange={e => setWorkspaceId(e.target.value)}><option value="">انتخاب رویداد</option>{events.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <label className="block space-y-1"><span className="text-sm">نقش</span><select className={field} value={role} onChange={e => setRole(e.target.value as EventRole)}><option value="editor">ویرایشگر</option><option value="viewer">بینندهٔ گزارش</option></select></label>
          <div className="sm:col-span-3"><button type="submit" className={studioPrimary} disabled={busy || !!editing || !userId || !workspaceId}>ذخیرهٔ دسترسی</button></div>
        </form>
      </section>
      <section className={studioPanel}>
        <h2 className="text-lg font-bold">دسترسی‌های ثبت‌شده</h2>
        {!grants.length && <p className="mt-3 text-sm text-[#ccc4d5]">هنوز دسترسی‌ای ثبت نشده است.</p>}
        <ul className="mt-3 divide-y divide-white/10">{grants.map(grant => {
          const userName = accounts.find(account => account.id === grant.userId)?.name ?? "کاربر";
          const eventName = events.find(event => event.id === grant.workspaceId)?.name ?? "فضای کاری";
          const draft = editing?.userId === grant.userId && editing.workspaceId === grant.workspaceId ? editing : null;
          return <li key={grant.userId + ":" + grant.workspaceId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 break-words"><strong>{userName}</strong> · {eventName} · {roleLabel[grant.role]}</div>
            {draft ? <form aria-label={`ویرایش دسترسی ${userName} در ${eventName}`} className="flex w-full flex-wrap items-end gap-2 sm:w-auto"
              onSubmit={async event => {
                event.preventDefault();
                if (draft.role === grant.role) return;
                if (await save(grant.userId, grant.workspaceId, draft.role)) setEditing(null);
              }}>
              <label className="block min-w-0 flex-1 space-y-1">
                <span className="text-xs text-[#ccc4d5]">نقش جدید</span>
                <select className={field} disabled={busy} value={draft.role}
                  onChange={event => setEditing({ ...draft, role: event.target.value as EventRole })}>
                  <option value="editor">{roleLabel.editor}</option><option value="viewer">{roleLabel.viewer}</option>
                </select>
              </label>
              <button type="submit" className={studioPrimary} disabled={busy || draft.role === grant.role}>ذخیرهٔ تغییر</button>
              <button type="button" className={actions} disabled={busy} onClick={() => { setEditing(null); setError(""); }}>انصراف</button>
            </form> : <div className="flex flex-wrap gap-2">
              <button type="button" className={actions} disabled={busy || !!editing} onClick={() => { setEditing({ ...grant }); setNotice(""); setError(""); }}
                aria-label={`ویرایش دسترسی ${userName} در ${eventName}`}>ویرایش</button>
              <button type="button" className={actions} disabled={busy || !!editing} onClick={() => void save(grant.userId, grant.workspaceId, null)}>برداشتن دسترسی</button>
            </div>}
          </li>;
        })}</ul>
      </section>
  </SettingsFrame>;
}
