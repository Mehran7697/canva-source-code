import { HttpError, json, requireApiUser, route } from "@/lib/server/http";
import { getStoryReportPoster } from "@/lib/server/story-reports";

export const GET = route(async (_request, ctx: { params: Promise<{ id: string; outputId: string }> }) => {
  const user = await requireApiUser();
  const { id, outputId } = await ctx.params;
  const poster = await getStoryReportPoster(user, id, outputId);
  if (!poster) throw new HttpError(404, "خروجی پیدا نشد.");
  return json({ poster });
});
