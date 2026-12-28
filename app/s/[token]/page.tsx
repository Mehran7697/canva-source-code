import { isPanelOwner } from "@/lib/server/panel-users";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PosterForm } from "@/components/poster-form";
import { hasParticipantCounter } from "@/lib/design/participant-counter";
import { getParticipantCount } from "@/lib/server/participant-counter";
import { isPosterShare } from "@/lib/design/navigation";
import { SharedViewer } from "@/components/shared-viewer";
import { Spinner } from "@/components/ui/input";
import { getDesign, getDesignByShareToken } from "@/lib/server/designs";
import { getCurrentUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "طرح اشتراک‌گذاری‌شده", robots: { index: false, follow: false } };

export default function SharedPage({ params }: PageProps<"/s/[token]">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-brand-600">
          <Spinner size={28} />
        </div>
      }
    >
      <Shared params={params} />
    </Suspense>
  );
}

async function Shared({ params }: { params: PageProps<"/s/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  const design = await getDesignByShareToken(token);
  if (!design) notFound();
  const responsive = design.doc.posterLayout === "responsive";
  if (isPosterShare(design.doc)) return <PosterForm doc={design.doc} title={design.title} responsive={responsive} presentation participantCounter={hasParticipantCounter(design.doc) ? { token, revision: design.revision, initialCount: await getParticipantCount(design.id).catch(() => null) } : undefined} storyReporting={design.doc.storyPoster ? { token, revision: design.revision } : undefined} />;
  const user = await getCurrentUser();
  const isOwner = Boolean(user && isPanelOwner(user) && await getDesign(user.id, design.id));
  // Only expose what a viewer needs: never owner ids or the internal design id.
  return <SharedViewer token={token} title={design.title} doc={design.doc} isOwner={isOwner} authorName={user?.name ?? ""} />;
}
