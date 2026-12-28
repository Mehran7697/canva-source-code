import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/dashboard/settings-frame";
import { SettingsAccount } from "@/components/dashboard/settings-account";
import { emailConfigured } from "@/lib/server/email";
import { requireSettingsPageOwner } from "@/lib/server/settings";

export const metadata: Metadata = { title: "حساب و امنیت", robots: { index: false, follow: false } };

export default function AccountPage() {
  return <Suspense fallback={<SettingsSkeleton />}><OwnerAccount /></Suspense>;
}

async function OwnerAccount() {
  const user = await requireSettingsPageOwner("/dashboard/settings/account");
  return <SettingsAccount name={user.name} email={user.email} recoveryReady={emailConfigured()} />;
}
