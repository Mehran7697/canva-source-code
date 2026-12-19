import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountAction } from "@/components/auth/account-action";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "بازنشانی رمز عبور" };

export default function ResetPasswordPage() {
  return <AuthShell title="رمز عبورت را بازنشانی کن" subtitle="یک رمز جدید برای حسابت انتخاب کن."><Suspense><AccountAction purpose="reset" /></Suspense></AuthShell>;
}
