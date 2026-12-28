import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Link2 } from "lucide-react";
import { Suspense } from "react";
import { hasStudioAccess, listReportEvents } from "@/lib/server/panel-access";
import { isPanelOwner } from "@/lib/server/panel-users";
import { requireReportViewer } from "@/lib/server/report-session";
import { listStoryReports } from "@/lib/server/story-reports";
import { ReportFrame, ReportSkeleton } from "@/components/dashboard/report-frame";
import { studioCard, studioCollectionGrid, studioEmpty, studioMeta, studioSectionTitle, studioThumb, studioTitle } from "@/components/dashboard/workspace-style";
import { formatNumber } from "@/lib/i18n";

export const metadata: Metadata = { title: "گزارش رویدادها", robots: { index: false, follow: false } };

export default function ReportsPage() {
  return <Suspense fallback={<ReportSkeleton />}><PrivateReports /></Suspense>;
}

async function PrivateReports() {
  const user = await requireReportViewer("/dashboard/reports");
  const owner = isPanelOwner(user);
  const [events, studio, reports] = await Promise.all([listReportEvents(user), hasStudioAccess(user), listStoryReports(user)]);
  return <ReportFrame title="گزارش رویدادها"
    back={studio ? { href: "/dashboard", label: "بازگشت به داشبورد" } : undefined}
    description="خروجی‌های واقعی قصه‌ساز از لینک اشتراک ثبت می‌شوند. آمار افراد یکتا پس از اتصال به شاد قابل سنجش است.">
    {!reports.length && <p className={`${studioEmpty} text-xs text-[#aaa5b2]`}>{owner ? "هنوز قصه‌سازی برای گزارش پیدا نشد. یک طرح قصه‌ساز بساز و لینک اشتراک خودش را برای شرکت در رویداد باز کن." : events.length ? "در رویدادهای مجاز هنوز طرح قصه‌ساز ثبت نشده است." : "هنوز دسترسی گزارش هیچ رویدادی به این حساب داده نشده است."}</p>}
    {!!reports.length && <section aria-labelledby="event-reports-title">
      <h2 id="event-reports-title" className={`mb-5 ${studioSectionTitle}`}>رویدادها</h2>
      <ul className={studioCollectionGrid}>{reports.map(report => <li key={report.id} className={`group relative min-w-0 ${studioCard}`}>
        <Link href={`/dashboard/reports/${report.id}`} aria-label={`دیدن گزارش و خروجی‌ها: ${report.title}`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-violet-300">
          <div className={studioThumb}><LayoutGrid className="size-8 text-[#b58bf4]" aria-hidden="true" /></div>
          <h3 title={report.title} className={`mt-3 truncate ${studioTitle}`}>{report.title}</h3>
          <div className={`mt-1 flex flex-wrap items-center justify-between gap-x-2 ${studioMeta}`}>
            <span>{report.workspaceName ?? "طرح شخصی مالک"}</span><span>{formatNumber(report.registered)} خروجی</span>
          </div>
        </Link>
        {report.sharePath && <Link href={report.sharePath} title="باز کردن لینک ثبت‌دار قصه‌ساز" aria-label="باز کردن لینک ثبت‌دار قصه‌ساز"
          className="absolute end-4 top-4 grid size-8 place-items-center rounded-full border border-white/15 bg-[#211e29] text-white hover:bg-[#7140b8] focus-visible:outline-2 focus-visible:outline-violet-300">
          <Link2 size={15} aria-hidden="true" />
        </Link>}
      </li>)}</ul>
    </section>}
    <ul className="space-y-2">{events.filter(event => !reports.some(report => report.workspaceId === event.id)).map(event => <li key={event.id} className="rounded-xl border border-white/10 p-4 text-sm"><strong>{event.name}</strong> · هنوز قصه‌سازی در این فضای کاری نیست.</li>)}</ul>
  </ReportFrame>;
}
