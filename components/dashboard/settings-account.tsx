"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import { studioAction, studioField, studioPanel, studioPrimary } from "./workspace-style";
import { SettingsFrame } from "./settings-frame";

export function SettingsAccount({ name, email, recoveryReady }: { name: string; email: string; recoveryReady: boolean }) {
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(name);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setMessage(""); setError("");
    try {
      const updated = await api<{ name: string }>("/api/settings/account", { method: "PATCH", json: { name: value } });
      setSaved(updated.name); setValue(updated.name); setMessage("نام نمایشی ذخیره شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره انجام نشد.");
    } finally { setPending(false); }
  }

  return <SettingsFrame current="account" title="حساب و امنیت">
    <section className={studioPanel}>
      <h2 className="mb-4 text-lg font-bold">اطلاعات حساب مالک</h2>
      <p className="mb-4 text-sm text-[#ccc4d5]">نام کاربری: <bdi>{email}</bdi></p>
      <form className="space-y-3" onSubmit={submit}>
        <label className="block space-y-1"><span className="text-sm">نام نمایشی</span><input name="name" required maxLength={80} value={value} onChange={event => setValue(event.target.value)} className={`${studioField} block max-w-sm`} /></label>
        <button type="submit" disabled={pending || !value.trim() || value.trim() === saved} className={studioPrimary}>ذخیرهٔ نام</button>
      </form>
      {message && <p className="mt-3 text-sm text-emerald-200" role="status">{message}</p>}
      {error && <p className="mt-3 text-sm text-rose-200" role="alert">{error}</p>}
    </section>
    <section className={studioPanel}>
      <h2 className="mb-3 text-lg font-bold">امنیت ورود</h2>
      <dl className="space-y-2 text-sm text-[#ccc4d5]">
        <div><dt className="inline font-bold">روش ورود: </dt><dd className="inline">نام کاربری و رمز عبور</dd></div>
        <div><dt className="inline font-bold">ثبت‌نام عمومی: </dt><dd className="inline">بسته</dd></div>
        <div><dt className="inline font-bold">ایمیل بازیابی رمز: </dt><dd className="inline">{recoveryReady ? "تنظیم شده" : "هنوز تنظیم نشده"}</dd></div>
      </dl>
      {recoveryReady && <Link href="/forgot-password" className={`${studioAction} mt-4`}>بازیابی رمز</Link>}
    </section>
  </SettingsFrame>;
}
