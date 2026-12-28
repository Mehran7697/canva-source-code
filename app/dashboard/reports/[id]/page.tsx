import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportFrame, ReportSkeleton, reportStatCard, reportStatsGrid } from "@/components/dashboard/report-frame";
import { studioAction, studioCollectionGrid, studioEmpty, studioSectionTitle } from "@/components/dashboard/workspace-style";
import { StoryReportCard } from "@/components/dashboard/story-report-download";
import { formatNumber } from "@/lib/i18n";
import { storyReportCaption } from "@/lib/design/story-report-caption";
import { requireReportViewer } from "@/lib/server/report-session";
import { getStoryReport } from "@/lib/server/story-reports";

export const metadata: Metadata = { title: "خروجی‌های رویداد", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string | string[] }> };

export default function ReportPage({ params, searchParams }: Props) {
  return <Suspense fallback={<ReportSkeleton detail />}><PrivateStoryReport params={params} searchParams={searchParams} /></Suspense>;
}

async function PrivateStoryReport({ params, searchParams }: Props) {
  const { id } = await params;
  const user = await requireReportViewer(`/dashboard/reports/${id}`);
  const { page: requested } = await searchParams;
  const report = await getStoryReport(user, id, typeof requested === "string" ? Number(requested) : 1);
  if (!report) notFound();
  return <ReportFrame title={report.title}
    back={{ href: "/dashboard/reports", label: "بازگشت به گزارش‌ها" }}
    description="تعداد تکمیل‌های ثبت‌شده از لینک خود پوسترساز است؛ نه تعداد افراد یکتا. پیش‌نمایش و لینک استاتیک GitHub آمار نمی‌فرستند.">
    <dl className={reportStatsGrid} aria-label="آمار قصه‌ساز">
      {[["پوستر ساخته‌شده", report.registered], ["قصهٔ متفاوت", report.variants], ["خروجی در ۷ روز اخیر", report.recentCount]].map(([label, count]) =>
        <div key={label} className={reportStatCard}><dt className="text-xs text-[#aaa5b2]">{label}</dt><dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{formatNumber(Number(count))}</dd></div>)}
    </dl>
    {report.rows.length ? <section id="report-outputs" aria-label="خروجی‌های اخیر" className="scroll-mt-6"><h2 className={`mb-5 ${studioSectionTitle}`}>پوسترهای ساخته‌شده</h2>
      <ol className={studioCollectionGrid}>
        {report.rows.map(row => <StoryReportCard key={row.id} designId={id} outputId={row.id}
          {...storyReportCaption(row.id, row.createdAt)} createdAt={row.createdAt} />)}
      </ol>
      {report.pages > 1 && <nav aria-label="صفحه‌بندی خروجی‌ها" className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        {report.page > 1 && <Link className={studioAction} href={`?page=${report.page - 1}#report-outputs`}>صفحهٔ قبل</Link>}
        <span>صفحهٔ {formatNumber(report.page)} از {formatNumber(report.pages)}</span>
        {report.page < report.pages && <Link className={studioAction} href={`?page=${report.page + 1}#report-outputs`}>صفحهٔ بعد</Link>}
      </nav>}
    </section> : <p className={`${studioEmpty} text-xs text-[#aaa5b2]`}>هنوز کسی از لینک ثبت‌دار به نتیجه نرسیده است. خروجی‌های پیش از فعال‌شدن ثبت قابل بازیابی نیستند.</p>}
  </ReportFrame>;
}
