import { requireStudioUser } from "@/lib/server/panel-access";
import { z } from "zod";
import { posterDraftSchema } from "@/lib/design/poster-draft";
import { HttpError, json, rateLimit, readJson, route } from "@/lib/server/http";

const model = "qwen2.5:1.5b";
const endpoint = "http://127.0.0.1:11434";
const disconnected = "مدل محلی آماده نیست. می‌تونی بدون هوش مصنوعی از قالب آماده شروع کنی.";
const local = /^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i;

export const POST = route(async (request) => {
  const host = request.headers.get("host") ?? "";
  if (!local.test(host) || request.headers.get("origin") !== "http://" + host) throw new HttpError(403, "این مدل فقط روی رایانهٔ خودت کار می‌کند.");
  const user = await requireStudioUser();
  const { topic } = await readJson(request, z.object({ topic: z.string().trim().min(3).max(120) }), 1024);
  rateLimit("local-poster-ai:" + user.id, 5, 60_000);

  let list: Response;
  try { list = await fetch(endpoint + "/api/tags", { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2000) }); }
  catch { throw new HttpError(503, disconnected); }
  if (!list.ok) throw new HttpError(503, disconnected);
  const tags = await list.json() as { models?: { name?: string; size?: number }[] };
  if (!Array.isArray(tags.models) || !tags.models.some(item => item.name === model && Number(item.size) > 400_000_000))
    throw new HttpError(503, disconnected);
  let response: Response;
  try {
    response = await fetch(endpoint + "/api/generate", {
      method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", redirect: "error",
      body: JSON.stringify({
        model, stream: false, format: "json", options: { num_ctx: 1024, num_predict: 220, temperature: 0.45 },
        system: "Write Persian copy for a student-friendly educational poster. Return a JSON object with headline (1 to 56 characters), subtitle (1 to 160 characters), theme (violet, green or warm). Do not ask for personal data. Output only JSON.",
        prompt: topic,
      }), signal: AbortSignal.timeout(60_000),
    });
  } catch { throw new HttpError(502, "مدل محلی به‌موقع پاسخ نداد. دوباره امتحان کن."); }
  if (!response.ok) throw new HttpError(502, "مدل محلی نتونست طرح رو بسازه.");
  try {
    const payload = await response.json() as { response?: string };
    return json({ draft: posterDraftSchema.parse(JSON.parse(payload.response ?? "")) });
  } catch { throw new HttpError(502, "پیشنهاد مدل قابل‌خواندن نبود. موضوع را کوتاه‌تر کن یا از قالب آماده شروع کن."); }
});
