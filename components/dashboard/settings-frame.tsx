import Link from "next/link";
import type { ReactNode } from "react";
import { SettingsNav, type SettingsSection } from "./settings-nav";
import { studioAction, studioCard, studioCollectionGrid, studioMeta, studioPanel, studioSectionTitle, studioThumb } from "./workspace-style";

export function SettingsFrame({ current, title, description, children }: { current: SettingsSection; title: string; description?: string; children: ReactNode }) {
  return <div className="space-y-6">
    <header className={studioPanel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={studioSectionTitle}>{title}</h1>
        <Link href="/dashboard" className={studioAction}>بازگشت به داشبورد</Link>
      </div>
      {description && <p className={`mt-2 leading-6 ${studioMeta}`}>{description}</p>}
    </header>
    <SettingsNav current={current} />
    {children}
  </div>;
}

export function SettingsSkeleton({ overview = false }: { overview?: boolean }) {
  return <div role="status" aria-label="بارگیری تنظیمات" aria-busy="true" className="space-y-6">
    <div aria-hidden="true" className={studioPanel}><div className="h-7 w-40 rounded-md bg-white/10 motion-safe:animate-pulse" /><div className="mt-2 h-6 max-w-sm rounded-md bg-white/5 motion-safe:animate-pulse" /></div>
    <div aria-hidden="true" className="flex flex-wrap gap-2">{[0, 1, 2, 3, 4].map(key => <div key={key} className="h-7 w-20 rounded-full bg-white/5 motion-safe:animate-pulse" />)}</div>
    {overview ? <div aria-hidden="true" className={studioCollectionGrid}>{[0, 1, 2, 3].map(key => <div key={key} className={studioCard}><div className={studioThumb}><div className="size-8 rounded-md bg-white/10 motion-safe:animate-pulse" /></div><div className="mt-3 h-4 w-3/5 rounded bg-white/10 motion-safe:animate-pulse" /></div>)}</div>
      : <div aria-hidden="true" className={studioPanel}><div className="h-6 w-40 rounded bg-white/10 motion-safe:animate-pulse" /><div className="mt-4 h-10 max-w-sm rounded-lg bg-white/5 motion-safe:animate-pulse" /></div>}
  </div>;
}
