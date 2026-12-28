import { requirePanelOwner } from "@/lib/server/panel-access";
import { deleteFolder } from "@/lib/server/designs";
import { HttpError, json, route } from "@/lib/server/http";

type Ctx = RouteContext<"/api/folders/[id]">;

export const DELETE = route(async (_request, ctx: Ctx) => {
  const user = await requirePanelOwner();
  const { id } = await ctx.params;
  if (!(await deleteFolder(user.id, id))) throw new HttpError(404, "پوشه پیدا نشد");
  return json({ ok: true });
});
