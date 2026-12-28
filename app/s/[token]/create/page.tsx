import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PosterForm } from "@/components/poster-form";
import { hasParticipantCounter } from "@/lib/design/participant-counter";
import { getParticipantCount } from "@/lib/server/participant-counter";
import { Spinner } from "@/components/ui/input";
import { getDesignByShareToken } from "@/lib/server/designs";

export const metadata: Metadata = { title: "شخصی‌سازی پوستر", robots: { index: false, follow: false } };

export default function CreatePosterPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center text-brand-600"><Spinner size={28} /></div>}>
      <CreatePoster params={params} />
    </Suspense>
  );
}

async function CreatePoster({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const design = await getDesignByShareToken(token);
  if (!design?.doc.posterFields?.some((field) => field.kind !== "button")) notFound();
  return <PosterForm doc={design.doc} title={design.title} responsive={design.doc.posterLayout === "responsive"} presentation participantCounter={hasParticipantCounter(design.doc) ? { token, revision: design.revision, initialCount: await getParticipantCount(design.id).catch(() => null) } : undefined} storyReporting={design.doc.storyPoster ? { token, revision: design.revision } : undefined} />;
}
