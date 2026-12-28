"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import type { PanelAccount } from "@/lib/server/panel-users";

import { studioAction, studioField, studioPanel, studioPrimary } from "./workspace-style";
import { SettingsFrame } from "./settings-frame";

const field = studioField;

export function SettingsUsers({ initialUsers }: { initialUsers: PanelAccount[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true); setError(""); setNotice("");
    try {
      const { user } = await api<{ user: PanelAccount }>("/api/settings/users", {
        method: "POST",
        json: { name: values.get("name"), email: values.get("email"), password: values.get("password") },
      });
      setUsers(rows => [...rows, user]);
      form.reset();
      setNotice("حساب ساخته شد. هیچ ایمیلی به‌طور خودکار ارسال نشد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "حساب ساخته نشد.");
    } finally { setBusy(false); }
  }

  async function toggle(account: PanelAccount) {
    setBusy(true); setError(""); setNotice("");
    try {
      const { user } = await api<{ user: PanelAccount }>(`/api/settings/users/${account.id}`, {
        method: "PATCH", json: { active: !account.active },
      });
      setUsers(rows => rows.map(row => row.id === user.id ? user : row));
      setNotice(user.active ? "حساب دوباره فعال شد." : "حساب غیرفعال شد و نشست‌های قبلی آن بسته شدند.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "وضعیت حساب تغییر نکرد.");
    } finally { setBusy(false); }
  }

  return (
    <SettingsFrame current="users" title="تنظیمات کاربران" description="ساخت و مدیریت حساب‌های تأییدشدهٔ پوسترساز. ثبت‌نام عمومی بسته است.">
        {error && <p role="alert" className="rounded-xl bg-rose-950 p-3 text-sm text-rose-100">{error}</p>}
        {notice && <p role="status" className="rounded-xl bg-emerald-950 p-3 text-sm text-emerald-100">{notice}</p>}
        <section className={studioPanel} aria-labelledby="create-user-heading">
          <h2 id="create-user-heading" className="text-lg font-bold">افزودن کاربر</h2>
          <form onSubmit={create} className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1"><span className="text-sm">نام</span><input className={field} name="name" required maxLength={80} /></label>
            <label className="block space-y-1"><span className="text-sm">ایمیل / نام کاربری</span><input className={field} name="email" type="email" dir="ltr" required maxLength={254} autoComplete="off" /></label>
            <label className="block space-y-1"><span className="text-sm">رمز اولیه</span><input className={field} name="password" dir="ltr" type="password" required minLength={12} maxLength={200} autoComplete="new-password" /></label>
            <div className="sm:col-span-3"><button className={studioPrimary} type="submit" disabled={busy}>ساخت حساب</button></div>
          </form>
          <p className="mt-3 text-xs leading-6 text-[#ccc4d5]">ایمیل دعوت خودکار نیست. رمز اولیه را فقط از مسیر امن به خود کاربر بده. نقش هر کاربر را در تب «سطح دسترسی» برای رویداد موردنظر تعیین کن.</p>
        </section>
        <section className={studioPanel} aria-labelledby="users-heading">
          <h2 id="users-heading" className="text-lg font-bold">حساب‌ها</h2>
          <ul className="mt-3 divide-y divide-white/10">
            {users.map(account => <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words font-semibold">{account.name}</p>
                <p className="break-all text-xs text-[#ccc4d5]" dir="ltr">{account.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#ccc4d5]">{account.owner ? "مالک" : account.active ? "فعال" : "غیرفعال"}</span>
                {!account.owner && <button type="button" disabled={busy} onClick={() => void toggle(account)} className={`${studioAction} disabled:opacity-50`} aria-label={(account.active ? "غیرفعال‌کردن " : "فعال‌کردن ") + account.name}>{account.active ? "غیرفعال‌کردن" : "فعال‌کردن"}</button>}
              </div>
            </li>)}
          </ul>
        </section>
    </SettingsFrame>
  );
}
