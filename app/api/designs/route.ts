import { assertPanelOwner } from "@/lib/server/panel-access";
import { assertStudioWorkspace, requireStudioUser } from "@/lib/server/panel-access";
import { HttpError, json, readJson, route } from "@/lib/server/http";
import { createDesign, listDesigns } from "@/lib/server/designs";
import { createDesignSchema, MAX_DOC_BYTES } from "@/lib/server/schemas";
import { parseDesignDoc } from "@/lib/design/types";
import { getWorkspaceRole } from "@/lib/server/workspaces";
import { z } from "zod";

export const GET = route(async (request) => {
  const user = await requireStudioUser();
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) || undefined;
  const params = new URL(request.url).searchParams;
  const view = params.get("view") === "trash" ? "trash" : params.get("view") === "favourites" ? "favourites" : params.get("view") === "campaigns" ? "campaigns" : "active";
  if (view === "trash") assertPanelOwner(user);
  const workspaceId = params.get("workspace") || undefined;
  if (workspaceId && !z.uuid().safeParse(workspaceId).success) throw new HttpError(400, "فضای کاری نامعتبر است");
  await assertStudioWorkspace(user, workspaceId);
  return json({ designs: await listDesigns(user.id, q, view, params.get("folder") || undefined, workspaceId) });
});

export const POST = route(async (request) => {
  const user = await requireStudioUser();
  const body = await readJson(request, createDesignSchema, MAX_DOC_BYTES);
  await assertStudioWorkspace(user, body.workspaceId);
  const doc = parseDesignDoc(body.doc);
  if (!doc.ok) throw new HttpError(400, doc.error);
  if (body.workspaceId && !["admin", "editor"].includes(await getWorkspaceRole(user.id, body.workspaceId) ?? "")) throw new HttpError(403, "در این فضای کاری اجازهٔ ویرایش نداری");
  const design = await createDesign(user.id, body.title ?? "طرح بدون عنوان", doc.value, null, body.workspaceId);
  return json({ design: { id: design.id } }, 201);
});
