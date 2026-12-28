import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/dashboard/settings-frame";
import { SettingsWorkspaces } from "@/components/dashboard/settings-workspaces";
import { listReportEvents } from "@/lib/server/panel-access";
import { requireSettingsPageOwner } from "@/lib/server/settings";

export const metadata: Metadata = { title: "فضاهای کاری", robots: { index: false, follow: false } };

export default function WorkspacesPage() {
  return <Suspense fallback={<SettingsSkeleton />}><WorkspacesForOwner /></Suspense>;
}

async function WorkspacesForOwner() {
  const user = await requireSettingsPageOwner("/dashboard/settings/workspaces");
  return <SettingsWorkspaces initial={await listReportEvents(user)} />;
}
