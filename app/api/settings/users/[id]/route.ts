import { z } from "zod";
import { json, readJson, requireApiUser, route } from "@/lib/server/http";
import { setPanelAccountActive } from "@/lib/server/panel-users";

type Context = RouteContext<"/api/settings/users/[id]">;

export const PATCH = route(async (request, context: Context) => {
  const owner = await requireApiUser();
  const { id } = await context.params;
  const { active } = await readJson(request, z.object({ active: z.boolean() }).strict(), 1024);
  return json({ user: await setPanelAccountActive(owner, id, active) });
});
