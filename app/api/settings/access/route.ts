import { z } from "zod";
import { json, readJson, route } from "@/lib/server/http";
import { listEventGrants, requirePanelOwner, setEventGrant } from "@/lib/server/panel-access";

export const GET = route(async () => json({ grants: await listEventGrants(await requirePanelOwner()) }));

export const PUT = route(async request => {
  const owner = await requirePanelOwner();
  const input = await readJson(request, z.object({
    userId: z.uuid(), workspaceId: z.uuid(), role: z.enum(["editor", "viewer"]).nullable(),
  }).strict(), 4096);
  await setEventGrant(owner, input);
  return json({ grants: await listEventGrants(owner) });
});
