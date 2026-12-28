import { assertStudioDesign, requireStudioUser } from "@/lib/server/panel-access";
import { HttpError, json, route } from "@/lib/server/http";
import { getVersionDoc } from "@/lib/server/designs";

export const GET = route(async (_request, ctx: RouteContext<"/api/designs/[id]/versions/[versionId]">) => {
  const user = await requireStudioUser();
  const { id, versionId } = await ctx.params;
  await assertStudioDesign(user, id);
  const doc = await getVersionDoc(user.id, id, versionId);
  if (!doc) throw new HttpError(404, "نسخه پیدا نشد");
  return json({ doc });
});
