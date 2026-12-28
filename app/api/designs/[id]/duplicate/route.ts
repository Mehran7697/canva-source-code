import { assertStudioDesign, requireStudioUser } from "@/lib/server/panel-access";
import { HttpError, json, route } from "@/lib/server/http";
import { duplicateDesign } from "@/lib/server/designs";

export const POST = route(async (_request, ctx: RouteContext<"/api/designs/[id]/duplicate">) => {
  const user = await requireStudioUser();
  const { id } = await ctx.params;
  await assertStudioDesign(user, id);
  const copy = await duplicateDesign(user.id, id);
  if (!copy) throw new HttpError(404, "طرح پیدا نشد");
  return json({ design: { id: copy.id } }, 201);
});
