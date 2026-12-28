import { canOpenStudioDesign } from "@/lib/server/panel-access";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { hasPageTransitions } from "@/lib/design/page-transitions";
import { isGuidedEvent } from "@/lib/design/guided-event";
import { PosterForm } from "@/components/poster-form";
import { hasParticipantCounter } from "@/lib/design/participant-counter";
import { getParticipantCount } from "@/lib/server/participant-counter";
import { getDesign } from "@/lib/server/designs";
import { requirePageUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "پیش‌نمایش تعاملی" };
type Props = { params: Promise<{ id: string }> };

async function PreviewForUser({ params }: Props) {
  const { id } = await params;
  const user = await requirePageUser(`/design/${id}/preview`);
  if (!await canOpenStudioDesign(user, id)) notFound();
  const design = await getDesign(user.id, id);
  if (!design || (!design.doc.bookFestival && !design.doc.storyPoster && !isGuidedEvent(design.doc.pages) && !hasPageTransitions(design.doc.pages))) notFound();
  return <div dir="rtl">
    <div className="sticky top-0 z-30 flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-brand-200 bg-white px-4 py-2 text-sm text-ink-700">
      <Link href={`/design/${id}`} className="font-bold text-brand-700 hover:underline">بازگشت به ویرایشگر</Link>
      <span>پیش‌نمایش خصوصی · همان طرح ذخیره‌شده</span>
    </div>
    <PosterForm key={design.id} title={design.title} doc={design.doc} presentation defaultControls participantCounter={hasParticipantCounter(design.doc) ? { initialCount: await getParticipantCount(design.id).catch(() => null) } : undefined} />
  </div>;
}

export default function DesignPreviewPage({ params }: Props) {
  return <Suspense fallback={<p role="status" className="p-6">پیش‌نمایش در حال آماده‌شدن است…</p>}><PreviewForUser params={params} /></Suspense>;
}
