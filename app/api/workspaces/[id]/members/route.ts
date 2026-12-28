import { requirePanelOwner } from "@/lib/server/panel-access";
import { HttpError, json, route } from "@/lib/server/http";
import { listMembers } from "@/lib/server/workspaces";

type Ctx = RouteContext<"/api/workspaces/[id]/members">;

export const GET = route(async (_request, ctx: Ctx) => {
  const user = await requirePanelOwner();
  const { id } = await ctx.params;
  const members = await listMembers(user.id, id);
  if (!members) throw new HttpError(404, "فضای کاری پیدا نشد");
  return json({ members });
});
