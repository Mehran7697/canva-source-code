import { designRoute } from "@/lib/server/design-route";
import { HttpError, json, readJson } from "@/lib/server/http";
import { createVersion, listVersions } from "@/lib/server/designs";
import { createVersionSchema } from "@/lib/server/schemas";

export const GET = designRoute("studio", async (_request, { id }, user) => {
  const versions = await listVersions(user.id, id);
  if (!versions) throw new HttpError(404, "طرح پیدا نشد");
  return json({ versions });
});

export const POST = designRoute("studio", async (request, { id }, user) => {
  const body = await readJson(request, createVersionSchema, 2_000);
  const version = await createVersion(user.id, id, body.label || null);
  if (!version) throw new HttpError(404, "طرح پیدا نشد");
  return json({ version }, 201);
});
