import { Suspense, type ReactNode } from "react";
import { ReportShell, ReportSkeleton } from "@/components/dashboard/report-frame";
import { hasStudioAccess } from "@/lib/server/panel-access";
import { isPanelOwner } from "@/lib/server/panel-users";
import { getReportViewer } from "@/lib/server/report-session";

export default function ReportLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ReportShell><ReportSkeleton /></ReportShell>}>
    <PrivateReportShell>{children}</PrivateReportShell>
  </Suspense>;
}

async function PrivateReportShell({ children }: { children: ReactNode }) {
  const user = await getReportViewer();
  const navigation = user && await hasStudioAccess(user) ? { user, owner: isPanelOwner(user) } : undefined;
  return <ReportShell navigation={navigation}>{children}</ReportShell>;
}
