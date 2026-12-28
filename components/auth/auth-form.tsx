"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import { safeNext } from "@/lib/safe-redirect";
import { Button } from "@/components/ui/button";
import { Input, Spinner } from "@/components/ui/input";

export function AuthForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await api("/api/auth/login", {
        method: "POST",
        json: { email: form.get("email"), password: form.get("password") },
      });
      router.replace(next);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ورود انجام نشد.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink-700">نام کاربری</span>
        <Input name="email" type="email" autoComplete="username" required maxLength={254} placeholder="ایمیل حساب فعلی" className="h-12 rounded-xl px-4" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-ink-700">رمز عبور</span>
        <Input name="password" type="password" autoComplete="current-password" required maxLength={200} className="h-12 rounded-xl px-4" />
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger-600">{error}</p>}
      <Button type="submit" size="lg" className="lumio-gradient-btn mt-2 w-full rounded-xl" disabled={pending}>
        {pending && <Spinner />}
        ورود
      </Button>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="text-brand-700 hover:underline">فراموشی رمز</Link>
      </p>
    </form>
  );
}
