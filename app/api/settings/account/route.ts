import { z } from "zod";
import { HttpError, json, readJson, route } from "@/lib/server/http";
import { requirePanelOwner } from "@/lib/server/panel-access";
import { updateOwnerDisplayName } from "@/lib/server/settings";

export const PATCH = route(async request => {
  const owner = await requirePanelOwner();
  const { name } = await readJson(request, z.object({ name: z.string().trim().min(1).max(80) }).strict(), 4096);
  const saved = await updateOwnerDisplayName(owner, name);
  if (!saved) throw new HttpError(404, "حساب پیدا نشد.");
  return json(saved);
});
