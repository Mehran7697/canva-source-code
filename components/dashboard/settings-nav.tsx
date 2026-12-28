import Link from "next/link";
import { studioPill, studioPillOff, studioPillOn } from "./workspace-style";

export const settingsSections = [
  { id: "home", title: "نمای کلی", href: "/dashboard/settings" },
  { id: "account", title: "حساب و امنیت", href: "/dashboard/settings/account" },
  { id: "users", title: "تنظیمات کاربران", href: "/dashboard/settings/users" },
  { id: "access", title: "سطح دسترسی", href: "/dashboard/settings/access" },
  { id: "workspaces", title: "فضاهای کاری", href: "/dashboard/settings/workspaces" },
] as const;

export type SettingsSection = typeof settingsSections[number]["id"];

export function SettingsNav({ current }: { current: SettingsSection }) {
  return <nav aria-label="بخش‌های تنظیمات" className="flex flex-wrap items-center gap-2">
    {settingsSections.map(item => <Link key={item.id} href={item.href} aria-current={current === item.id ? "page" : undefined} className={`${studioPill} ${current === item.id ? studioPillOn : studioPillOff}`}>{item.title}</Link>)}
  </nav>;
}
