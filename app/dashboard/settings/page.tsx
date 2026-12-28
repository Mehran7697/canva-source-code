import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FolderKanban, KeyRound, ShieldCheck, UsersRound } from "lucide-react";
import { SettingsFrame, SettingsSkeleton } from "@/components/dashboard/settings-frame";
import { studioCard, studioCollectionGrid, studioMeta, studioThumb, studioTitle } from "@/components/dashboard/workspace-style";
import { requireSettingsPageOwner } from "@/lib/server/settings";

export const metadata: Metadata = { title: "تنظیمات", robots: { index: false, follow: false } };

const cards = [
  { title: "حساب و امنیت", text: "تغییر نام نمایشی و بررسی وضعیت بازیابی رمز.", href: "/dashboard/settings/account", icon: KeyRound },
  { title: "تنظیمات کاربران", text: "ساخت حساب، مشاهدهٔ کاربران و قطع یا فعال‌کردن دسترسی.", href: "/dashboard/settings/users", icon: UsersRound },
  { title: "سطح دسترسی", text: "تعیین ویرایشگر یا بینندهٔ گزارش برای هر رویداد.", href: "/dashboard/settings/access", icon: ShieldCheck },
  { title: "فضاهای کاری", text: "ساخت فضای کاری برای رویداد یا تغییر نام آن.", href: "/dashboard/settings/workspaces", icon: FolderKanban },
];

export default function SettingsPage() {
  return <Suspense fallback={<SettingsSkeleton overview />}><Overview /></Suspense>;
}

async function Overview() {
  await requireSettingsPageOwner("/dashboard/settings");
  return <SettingsFrame current="home" title="تنظیمات پوسترساز" description="حساب و فضاهای کاری را مدیریت کن و مشخص کن چه کسی به هر رویداد دسترسی دارد.">
    <ul className={studioCollectionGrid}>
      {cards.map(({ title, text, href, icon: Icon }) => <li key={href} className="group min-w-0">
        <Link href={href} className={`block h-full focus-visible:outline-2 focus-visible:outline-violet-300 ${studioCard}`}>
          <div className={studioThumb}><Icon aria-hidden="true" size={30} className="text-[#b58bf4]" /></div>
          <h2 className={`mt-3 ${studioTitle}`}>{title}</h2>
          <p className={`mt-1 leading-5 ${studioMeta}`}>{text}</p>
        </Link>
      </li>)}
    </ul>
  </SettingsFrame>;
}
