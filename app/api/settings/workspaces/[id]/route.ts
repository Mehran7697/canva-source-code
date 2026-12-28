import { z } from "zod";
import { HttpError, json, readJson, route } from "@/lib/server/http";
import { requirePanelOwner } from "@/lib/server/panel-access";
import { renameManagedWorkspace } from "@/lib/server/settings";

export const PATCH = route(async (request, ctx: { params: Promise<{ id: string }> }) => {
  const owner = await requirePanelOwner();
  const parsed = z.uuid().safeParse((await ctx.params).id);
  if (!parsed.success) throw new HttpError(404, "فضای کاری پیدا نشد.");
  const { name } = await readJson(request, z.object({ name: z.string().trim().min(1).max(80) }).strict(), 4096);
  const workspace = await renameManagedWorkspace(owner, parsed.data, name);
  if (!workspace) throw new HttpError(404, "فضای کاری پیدا نشد.");
  return json({ workspace });
});
