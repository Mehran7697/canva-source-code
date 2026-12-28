import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountAction } from "@/components/auth/account-action";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "تأیید ایمیل" };

export default function VerifyEmailPage() {
  return <AuthShell title="ایمیلت را تأیید کن" subtitle="برای تکمیل ساخت حساب، نشانی ایمیلت را تأیید کن."><Suspense><AccountAction purpose="verify" /></Suspense></AuthShell>;
}
