import { redirect } from "next/navigation";
import { hasStudioAccess } from "@/lib/server/panel-access";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BookFestivalDemo } from "@/components/book-festival-demo";
import { requirePageUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "جشنوارهٔ کتاب · نمونهٔ پوستر تعاملی" };

async function FestivalForUser() {
  const user = await requirePageUser("/dashboard/book-festival");
  if (!await hasStudioAccess(user)) redirect("/dashboard/reports");
  return <BookFestivalDemo />;
}

export default function FestivalPage() {
  return <Suspense fallback={<p role="status" className="p-6">در حال باز کردن نمونه…</p>}><FestivalForUser /></Suspense>;
}
