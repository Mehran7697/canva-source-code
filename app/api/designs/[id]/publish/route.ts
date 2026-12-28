import { requirePanelOwner } from "@/lib/server/panel-access";

import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { getDesign } from "@/lib/server/designs";
import { HttpError, json, rateLimit, readJson, route } from "@/lib/server/http";

const exec = promisify(execFile);
const input = z.object({ revision: z.number().int().nonnegative() }).strict();
const result = z.object({
  url: z.string().regex(/^https:\/\/mehran7697\.github\.io\/canva-source-code\/posters\/p-[0-9a-f]{32}\/$/),
  changed: z.boolean(),
});
let busy = false;

export const POST = route(async (request, ctx: RouteContext<"/api/designs/[id]/publish">) => {
  const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin") ?? "";
  if (process.env.POSTER_PAGES_PUBLISH !== "1" || !localHost.test(host) ||
      !["http://" + host, "https://" + host].includes(origin)) {
    throw new HttpError(403, "انتشار عمومی فقط از پنل محلی فعال است.");
  }
  const user = await requirePanelOwner();
  const { id } = await ctx.params;
  const design = await getDesign(user.id, id);
  if (!design || design.workspaceId) throw new HttpError(404, "این پوستر شخصی پیدا نشد.");
  const { revision } = await readJson(request, input, 512);
  if (design.revision !== revision) throw new HttpError(409, "طرح در تب دیگری تغییر کرده است. صفحه را تازه کن و دوباره منتشر کن.");
  if (busy) throw new HttpError(409, "انتشار دیگری در جریان است. کمی صبر کن و دوباره بزن.");
  rateLimit("poster-publish:" + user.id, 8, 60_000);
  busy = true;
  try {
    const { stdout } = await exec(process.execPath, [
      join(process.cwd(), "scripts", "poster-pages", "publish.mjs"), id, "--owned", user.id, String(revision),
    ], { cwd: process.cwd(), windowsHide: true, timeout: 180_000, maxBuffer: 1_000_000 });
    return json(result.parse(JSON.parse(stdout.trim())));
  } catch (error) {
    const reason = typeof error === "object" && error !== null && "stderr" in error ? String(error.stderr).trim() : "";
    if (reason === "PAGES_AUTH") throw new HttpError(503, "ورود یا اجازهٔ انتشار GitHub روی این رایانه برقرار نیست.");
    if (reason === "PAGES_IMAGE") throw new HttpError(422, "یکی از عکس‌های پوستر برای انتشار در دسترس نیست یا پشتیبانی نمی‌شود.");
    if (reason === "PAGES_CONFLICT" || reason === "PAGES_REVISION") throw new HttpError(409, "هم‌زمان تغییر دیگری رسیده است. دوباره تلاش کن.");
    throw new HttpError(502, "انتشار در GitHub کامل نشد. کمی بعد دوباره تلاش کن.");
  } finally { busy = false; }
});
