import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SettingsSkeleton } from "@/components/dashboard/settings-frame";
import { SettingsAccess } from "@/components/dashboard/settings-access";
import { listEventGrants, listReportEvents } from "@/lib/server/panel-access";
import { isPanelOwner, listPanelAccounts } from "@/lib/server/panel-users";
import { requirePageUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "سطح دسترسی", robots: { index: false, follow: false } };

export default function AccessPage() {
  return <Suspense fallback={<SettingsSkeleton />}><AccessForOwner /></Suspense>;
}

async function AccessForOwner() {
  const owner = await requirePageUser("/dashboard/settings/access");
  if (!isPanelOwner(owner)) notFound();
  const [accounts, events, grants] = await Promise.all([listPanelAccounts(owner), listReportEvents(owner), listEventGrants(owner)]);
  return <SettingsAccess accounts={accounts.filter(account => !account.owner)} events={events} initialGrants={grants} />;
}
