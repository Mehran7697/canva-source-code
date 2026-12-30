import { designRoute } from "@/lib/server/design-route";
import { HttpError, json } from "@/lib/server/http";
import { duplicateDesign } from "@/lib/server/designs";

export const POST = designRoute("studio", async (_request, { id }, user) => {
  const copy = await duplicateDesign(user.id, id);
  if (!copy) throw new HttpError(404, "طرح پیدا نشد");
  return json({ design: { id: copy.id } }, 201);
});
