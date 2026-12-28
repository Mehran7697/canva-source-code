import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { WorkspaceShell } from "./workspace-shell";
import { studioAction, studioCard, studioCollectionGrid, studioMeta, studioPanel, studioSectionTitle, studioThumb } from "./workspace-style";

const reportHeader = studioPanel;
export const reportStatsGrid = "grid grid-cols-3 gap-2 sm:gap-4";
export const reportStatCard = `${studioCard} flex min-h-24 flex-col justify-between p-2 sm:min-h-20 sm:p-3`;

export function ReportShell(props: Omit<ComponentProps<typeof WorkspaceShell>, "current">) {
  return <WorkspaceShell current="reports" {...props} />;
}

export function ReportFrame({ title, back, description, children }: {
  title: string; back?: { href: string; label: string }; description: string; children: ReactNode;
}) {
  return <>
    <header className={reportHeader}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={studioSectionTitle}>{title}</h1>
        {back && <Link className={studioAction} href={back.href}>{back.label}</Link>}
      </div>
      <p className={`mt-2 leading-6 ${studioMeta}`}>{description}</p>
    </header>
    {children}
  </>;
}

export function ReportSkeleton({ detail = false }: { detail?: boolean }) {
  return <div role="status" aria-label="بارگیری گزارش" aria-busy="true" className="space-y-10">
    <div aria-hidden="true" className={reportHeader}>
      <div className="flex justify-between gap-4">
        <div className="h-7 w-40 rounded-md bg-white/10 motion-safe:animate-pulse" />
        <div className="h-8 w-28 rounded-lg border border-white/10 bg-white/5 motion-safe:animate-pulse" />
      </div>
      <div className="mt-2 h-6 max-w-sm rounded-md bg-white/5 motion-safe:animate-pulse" />
    </div>
    {detail && <div aria-hidden="true" className={reportStatsGrid}>{[0, 1, 2].map(key =>
      <div key={key} className={reportStatCard}>
        <div className="h-4 w-3/4 rounded bg-white/10 motion-safe:animate-pulse" />
        <div className="h-6 w-8 rounded bg-white/10 motion-safe:animate-pulse" />
      </div>)}</div>}
    <div aria-hidden="true" className={studioCollectionGrid}>
      {(detail ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]).map(key => <div key={key} className={studioCard}>
        <div className={studioThumb}><div className="h-5/6 w-1/2 rounded bg-white/10 motion-safe:animate-pulse" /></div>
        <div className="mt-3 h-4 w-3/5 rounded bg-white/10 motion-safe:animate-pulse" />
        <div className="mt-2 h-3 w-2/5 rounded bg-white/5 motion-safe:animate-pulse" />
      </div>)}
    </div>
  </div>;
}
