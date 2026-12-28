import Link from "next/link";

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="postermaker-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#ff6b57" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#postermaker-g)" />
      <path d="M11 24V8h7a5 5 0 0 1 0 10h-7" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-lg font-semibold tracking-tight text-ink-950" aria-label="صفحهٔ اصلی پوسترساز">
      <LogoMark />
      <span className="text-lg">پوسترساز</span>
    </Link>
  );
}
