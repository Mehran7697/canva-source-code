import { z } from "zod";
import { json, readJson, requireApiUser, route } from "@/lib/server/http";
import { createPanelAccount, listPanelAccounts } from "@/lib/server/panel-users";
import { emailSchema } from "@/lib/server/schemas";

export const GET = route(async () => json({ users: await listPanelAccounts(await requireApiUser()) }));

export const POST = route(async request => {
  const owner = await requireApiUser();
  const input = await readJson(request, z.object({
    name: z.string().trim().min(1).max(80),
    email: emailSchema,
    password: z.string().min(12, "رمز باید دست‌کم ۱۲ نویسه باشد.").max(200),
  }).strict(), 10_000);
  return json({ user: await createPanelAccount(owner, input) }, 201);
});
