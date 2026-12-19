import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";

const NAV_ITEMS = [
  { label: "قالب‌ها", href: "#templates" },
  { label: "امکانات", href: "#features" },
  { label: "طرح‌های من", href: "/dashboard" },
];

export function LumioHeader() {
  return (
    <header className="relative z-50 bg-[#7927e8] text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 sm:px-6 md:flex md:min-h-18 md:justify-between lg:px-8">
        <Link href="/" className="flex min-h-16 w-fit items-center gap-2 whitespace-nowrap text-lg font-bold md:text-xl" aria-label="صفحهٔ اصلی پوسترساز">
          <LogoMark size={32} /> پوسترساز
        </Link>

        <nav className="order-last col-span-2 grid grid-cols-3 gap-1 border-t border-white/25 py-1 md:order-none md:flex md:gap-4 md:border-t-0 md:py-0" aria-label="ناوبری اصلی">
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-center text-sm font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-white hover:bg-white/10 sm:px-4">ورود</Link>
          <Link href="/signup" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-white px-3 text-xs font-bold text-[#26212e] shadow-sm transition-colors hover:bg-[#f2edf9] sm:px-5 sm:text-sm">ثبت‌نام رایگان</Link>
        </div>
      </div>
    </header>
  );
}
