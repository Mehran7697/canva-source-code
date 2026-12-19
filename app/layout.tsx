import type { Metadata, Viewport } from "next";
import "./canvas-fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "پوسترساز | ابزار طراحی", template: "%s | پوسترساز" },
  description: "پوسترساز ابزار طراحی پوستر، ارائه و پست شبکه‌های اجتماعی در مرورگر است.",
};

export const viewport: Viewport = {
  themeColor: "#7c3aed",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
