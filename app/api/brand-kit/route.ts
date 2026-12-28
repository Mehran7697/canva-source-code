import { requirePanelOwner } from "@/lib/server/panel-access";
import { getBrandKit, saveBrandKit } from "@/lib/server/brand-kit";
import { HttpError, json, readJson, route } from "@/lib/server/http";
import { brandKitSchema } from "@/lib/server/schemas";

export const GET = route(async () => {
  const user = await requirePanelOwner();
  return json({ brandKit: await getBrandKit(user.id) });
});

export const PUT = route(async (request) => {
  const user = await requirePanelOwner();
  const body = await readJson(request, brandKitSchema, 10_000);
  const brandKit = await saveBrandKit(user.id, body);
  if (!brandKit) throw new HttpError(400, "فایل نشان پیدا نشد");
  return json({ brandKit });
});
