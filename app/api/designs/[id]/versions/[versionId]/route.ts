import { designRoute } from "@/lib/server/design-route";
import { HttpError, json } from "@/lib/server/http";
import { getVersionDoc } from "@/lib/server/designs";

export const GET = designRoute<{ id: string; versionId: string }>("studio", async (_request, { id, versionId }, user) => {
  const doc = await getVersionDoc(user.id, id, versionId);
  if (!doc) throw new HttpError(404, "نسخه پیدا نشد");
  return json({ doc });
});
