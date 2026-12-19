import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "ورود" };

export default function LoginPage() {
  return (
    <AuthShell title="خوش برگشتی" subtitle="برای ادامهٔ طراحی وارد حساب کاربری‌ات شو.">
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </AuthShell>
  );
}
