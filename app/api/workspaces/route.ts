import { isPanelOwner } from "@/lib/server/panel-users";
import { listEditableEvents, requirePanelOwner, requireStudioUser } from "@/lib/server/panel-access";
import { HttpError, json, readJson, route } from "@/lib/server/http";
import { createWorkspace, listWorkspaces } from "@/lib/server/workspaces";
import { z } from "zod";

export const GET = route(async () => {
  const user = await requireStudioUser();
  return json({ workspaces: isPanelOwner(user) ? await listWorkspaces(user.id) : (await listEditableEvents(user)).map(space => ({ ...space, role: "editor" as const })) });
});

export const POST = route(async (request) => {
  const user = await requirePanelOwner();
  const { name } = await readJson(request, z.object({ name: z.string().trim().min(1).max(80) }));
  if (!name) throw new HttpError(400, "نام فضای کاری را وارد کن");
  return json({ workspace: await createWorkspace(user.id, name) }, 201);
});
