import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountAction } from "@/components/auth/account-action";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "فراموشی رمز عبور" };

export default function ForgotPasswordPage() {
  return <AuthShell title="رمز عبورت را فراموش کرده‌ای؟" subtitle="پیوند بازنشانی را به ایمیلت می‌فرستیم."><Suspense><AccountAction purpose="reset" /></Suspense></AuthShell>;
}
