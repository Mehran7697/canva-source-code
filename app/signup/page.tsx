import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "ساخت حساب" };

export default function SignupPage() {
  return (
    <AuthShell title="حساب کاربری‌ات را بساز" subtitle="طراحی را با سبک خودت شروع کن.">
      <Suspense>
        <AuthForm mode="signup" />
      </Suspense>
    </AuthShell>
  );
}
