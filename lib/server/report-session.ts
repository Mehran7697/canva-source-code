import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "./session";

export const getReportViewer = cache(getCurrentUser);

export async function requireReportViewer(next: string) {
  const viewer = await getReportViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`);
  return viewer;
}
