import { z } from "zod";
import { clientIp, json, rateLimit, readJson, route } from "@/lib/server/http";
import { registerStoryOutput } from "@/lib/server/story-reports";

const schema = z.object({
  id: z.uuid(), revision: z.number().int().nonnegative().max(2147483647),
  choices: z.array(z.number().int().min(0).max(3)).length(4),
}).strict();

export const POST = route(async (request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const data = await readJson(request, schema, 2048);
  rateLimit(`story-result-client:${clientIp(request)}`, 90, 60_000);
  rateLimit(`story-result-poster:${token.slice(0, 40)}`, 300, 60_000);
  const created = await registerStoryOutput(token, data);
  return json({ ok: true }, created ? 201 : 200);
});
