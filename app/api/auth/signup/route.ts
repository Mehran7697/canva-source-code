import { jsonError, route } from "@/lib/server/http";

// Panel accounts are provisioned by the owner; public registration is closed.
export const POST = route(async () => jsonError(403, "ساخت حساب آزاد نیست. برای دریافت دسترسی با مالک تماس بگیر."));
