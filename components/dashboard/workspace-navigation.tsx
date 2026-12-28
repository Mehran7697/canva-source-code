"use client";

import Link from "next/link";
import { FolderOpen, Home, LayoutGrid, LayoutTemplate, Plus, Settings } from "lucide-react";
import type { MouseEventHandler } from "react";
import { LogoMark } from "@/components/ui/logo";
import { UserMenu } from "./user-menu";

type Props = {
  user: { name: string; email: string };
  current: "home" | "reports" | "settings";
  canManageUsers: boolean;
  onCreate?: () => void;
  navigateSection?: MouseEventHandler<HTMLAnchorElement>;
};

const navItem = (active: boolean) => `flex w-full flex-col items-center gap-1 py-2.5 text-[11px] ${active ? "bg-white/10 text-white" : "text-[#bbb6c5] hover:bg-white/5 hover:text-white"}`;

export function WorkspaceSidebar({ user, current, canManageUsers, onCreate, navigateSection }: Props) {
  return (
      <aside className="sticky top-0 hidden h-screen w-[76px] shrink-0 flex-col items-center border-e border-white/10 bg-[#211e29] py-4 md:flex" aria-label="ناوبری فضای کاری">
        <Link href="/dashboard" className="mb-7 flex flex-col items-center gap-1.5 text-[10px] font-semibold text-white" aria-label="صفحهٔ اصلی پوسترساز">
          <LogoMark size={30} />
          <span>پوسترساز</span>
        </Link>
        {onCreate && <button type="button" onClick={onCreate} className="mb-5 flex flex-col items-center gap-1 text-[11px] font-medium text-[#e8e3ef]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#8138ed] to-[#ad4ad9] shadow-lg shadow-purple-900/30"><Plus className="h-6 w-6" /></span>
          ساخت
        </button>}
        <nav className="flex w-full flex-col items-center gap-1" aria-label="ناوبری اصلی">
          <Link href="/dashboard" aria-current={current === "home" ? "page" : undefined} className={navItem(current === "home")}><Home className="h-5 w-5" />خانه</Link>
          <a href={navigateSection ? "#designs" : "/dashboard#designs"} onClick={navigateSection} className="flex w-full flex-col items-center gap-1 py-2.5 text-[11px] text-[#bbb6c5] transition-colors hover:bg-white/5 hover:text-white"><FolderOpen className="h-5 w-5" />پروژه‌ها</a>
          <a href={navigateSection ? "#templates" : "/dashboard#templates"} onClick={navigateSection} className="flex w-full flex-col items-center gap-1 py-2.5 text-[11px] text-[#bbb6c5] transition-colors hover:bg-white/5 hover:text-white"><LayoutTemplate className="h-5 w-5" />قالب‌ها</a>
          <Link href="/dashboard/reports" aria-current={current === "reports" ? "page" : undefined} className={navItem(current === "reports")}><LayoutGrid className="h-5 w-5" aria-hidden="true" />گزارش‌ها</Link>
          {canManageUsers && <Link href="/dashboard/settings" aria-current={current === "settings" ? "page" : undefined} className={navItem(current === "settings")}><Settings className="h-5 w-5" aria-hidden="true" />تنظیمات</Link>}
        </nav>
        <div className="mt-auto"><UserMenu name={user.name} email={user.email} compact inSidebar /></div>
      </aside>
  );
}

export function WorkspaceMobileHeader({ user, current, canManageUsers, onCreate }: Props) {
  return (
        <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#211e29] px-4 md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 text-base font-semibold text-white"><LogoMark size={30} />پوسترساز</Link>
          <div className="flex items-center gap-3">
            {onCreate && <button type="button" onClick={onCreate} aria-label="ساخت طرح" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#8138ed] text-white"><Plus className="h-5 w-5" /></button>}
            <Link href="/dashboard/reports" aria-label="گزارش‌ها" aria-current={current === "reports" ? "page" : undefined} className={`grid h-9 w-9 place-items-center rounded-full text-white hover:bg-white/10 ${current === "reports" ? "bg-white/10" : ""}`}><LayoutGrid className="h-5 w-5" aria-hidden="true" /></Link>
            {canManageUsers && <Link href="/dashboard/settings" aria-label="تنظیمات" aria-current={current === "settings" ? "page" : undefined} className={`grid h-9 w-9 place-items-center rounded-full text-white hover:bg-white/10 ${current === "settings" ? "bg-white/10" : ""}`}><Settings className="h-5 w-5" aria-hidden="true" /></Link>}
            <UserMenu name={user.name} email={user.email} compact />
          </div>
        </header>
  );
}
