import { z } from "zod";
import { clientIp, json, rateLimit, readJson, route } from "@/lib/server/http";
import { publicParticipantCount, registerParticipant } from "@/lib/server/participant-counter";

const schema = z.object({ browserId: z.uuid(), revision: z.number().int().min(0).max(2147483647), pageId: z.string().min(1).max(64) }).strict();
type Context = { params: Promise<{ token: string }> };
export const GET = route(async (_request, ctx: Context) => {
  const {token} = await ctx.params;
  return json({ count: await publicParticipantCount(token) });
});
export const POST = route(async (request, ctx: Context) => {
  const {token} = await ctx.params;
  const data = await readJson(request, schema, 1024);
  rateLimit("poster-participant-client:" + clientIp(request), 120, 60_000);
  return json({ count: await registerParticipant(token, data) });
});
