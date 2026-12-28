import { json, route } from "@/lib/server/http";
import { requirePanelOwner, setEventGrant } from "@/lib/server/panel-access";

export const DELETE = route(async (_request, ctx: RouteContext<"/api/workspaces/[id]/members/[userId]">) => {
  const owner = await requirePanelOwner();
  const { id, userId } = await ctx.params;
  await setEventGrant(owner, { workspaceId: id, userId, role: null });
  return json({ ok: true });
});
