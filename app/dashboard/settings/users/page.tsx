import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/dashboard/settings-frame";
import { SettingsUsers } from "@/components/dashboard/settings-users";
import { listPanelAccounts } from "@/lib/server/panel-users";
import { requireSettingsPageOwner } from "@/lib/server/settings";

export const metadata: Metadata = { title: "تنظیمات کاربران", robots: { index: false, follow: false } };

export default function UsersPage() {
  return <Suspense fallback={<SettingsSkeleton />}><UsersForOwner /></Suspense>;
}

async function UsersForOwner() {
  const user = await requireSettingsPageOwner("/dashboard/settings/users");
  return <SettingsUsers initialUsers={await listPanelAccounts(user)} />;
}
