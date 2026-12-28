import { requirePanelOwner } from "@/lib/server/panel-access";
import { deleteComment } from "@/lib/server/comments";
import { HttpError, json, route } from "@/lib/server/http";

type Ctx = RouteContext<"/api/comments/[id]">;

export const DELETE = route(async (_request, ctx: Ctx) => {
  const user = await requirePanelOwner();
  const { id } = await ctx.params;
  if (!(await deleteComment(user.id, id))) throw new HttpError(404, "نظر پیدا نشد");
  return json({ ok: true });
});
