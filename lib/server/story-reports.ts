import "server-only";
import { query, queryOne, transaction } from "./db";
import { HttpError } from "./http";
import { isPanelOwner } from "./panel-users";
import type { User } from "./users";
import { applyStory, buildStory, STORY_QUESTIONS } from "@/lib/design/story-poster";
import { posterPageDownload } from "@/lib/design/poster-fields";
import type { DesignDoc, SerializedObject } from "@/lib/design/types";

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const SHARE = /^[A-Za-z0-9_-]{32}$/;
type ReportUser = Pick<User, "id">;
export type StoryReportSummary = { id: string; title: string; workspaceId: string | null; workspaceName: string | null; registered: number; latest: number | null; sharePath: string | null };
export type StoryReportRow = { id: string; createdAt: number; lines: string[] };

const allowed = `(($2::boolean AND (d.workspace_id IS NOT NULL OR d.owner_id = $1::uuid))
 OR EXISTS (SELECT 1 FROM workspace_report_members r WHERE r.workspace_id = d.workspace_id AND r.user_id = $1::uuid))`;

function printableLayers(layers: SerializedObject[]): SerializedObject[] {
  return layers.flatMap(layer => {
    if (layer.visible === false || layer.storyMock === true || layer.posterFieldId || layer.clickTarget) return [];
    if (!Array.isArray(layer.objects)) return [layer];
    const objects = printableLayers(layer.objects as SerializedObject[]);
    return objects.length ? [{ ...layer, objects }] : [];
  });
}

/** Accept only four indices from the current public form; never accept uploaded files, free text, or identity. */
export async function registerStoryOutput(token: string, input: { id: string; revision: number; choices: number[] }): Promise<boolean> {
  if (!SHARE.test(token) || !UUID.test(input.id) || !Number.isSafeInteger(input.revision) ||
      input.choices.length !== 4 || input.choices.some(index => !Number.isInteger(index) || index < 0 || index > 3)) {
    throw new HttpError(400, "پاسخ‌های قصه‌ساز معتبر نیست.");
  }
  return transaction(async client => {
    const { rows } = await client.query<{ id: string; revision: number; doc: DesignDoc }>(
      "SELECT id, revision, doc FROM designs WHERE share_token = $1 AND deleted_at IS NULL FOR SHARE", [token],
    );
    const design = rows[0], story = design?.doc.storyPoster;
    if (!design || !story) throw new HttpError(404, "قصه‌ساز فعال پیدا نشد.");
    if (design.revision !== input.revision) throw new HttpError(409, "طرح قصه‌ساز عوض شده است. صفحه را تازه کن.");
    const entries: Record<string, string> = {};
    for (const [pos, id] of story.questionIds.entries()) {
      const field = design.doc.posterFields?.find(field => field.id === id && field.kind === "choice");
      const choice = field?.kind === "choice" ? field.options[input.choices[pos]] : undefined;
      if (typeof choice !== "string") throw new HttpError(400, "گزینه‌های قصه‌ساز نامعتبرند.");
      entries[id] = choice;
    }
    const lines = buildStory(design.doc, entries), index = design.doc.pages.findIndex(page => page.id === story.pageId);
    if (!lines || index < 0) throw new HttpError(400, "نتیجهٔ قصه‌ساز آماده نیست.");
    const final = posterPageDownload(applyStory(design.doc, lines), index);
    const page = final.pages[0];
    const snapshot: DesignDoc = { version: 1, width: final.width, height: final.height, pages: [{ id: page.id, background: page.background, objects: printableLayers(page.objects) }] };
    const encoded = JSON.stringify(snapshot);
    if (Buffer.byteLength(encoded) > 250_000) throw new HttpError(413, "تصویر نتیجه برای ثبت گزارش بیش از حد بزرگ است.");
    const total = await client.query<{ count: number }>("SELECT LEAST(count(*), 50001)::int AS count FROM story_report_outputs WHERE design_id = $1", [design.id]);
    if ((total.rows[0]?.count ?? 0) >= 50_000) throw new HttpError(429, "سقف ثبت خروجی این رویداد پر شده است.");
    const inserted = await client.query(
      `INSERT INTO story_report_outputs (design_id, id, revision, created_at, lines, poster)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb) ON CONFLICT (design_id, id) DO NOTHING`,
      [design.id, input.id, design.revision, Date.now(), JSON.stringify(STORY_QUESTIONS.map(q => lines[q.token])), encoded],
    );
    return (inserted.rowCount ?? 0) > 0;
  });
}

export async function listStoryReports(user: ReportUser): Promise<StoryReportSummary[]> {
  const owner = isPanelOwner(user);
  return query<StoryReportSummary>(
    `SELECT d.id,d.title,d.workspace_id AS "workspaceId", w.name AS "workspaceName",
      n.registered, n.latest,
      CASE WHEN $2::boolean AND d.share_token IS NOT NULL AND d.doc ? 'storyPoster' THEN '/s/' || d.share_token ELSE NULL END AS "sharePath"
      FROM designs d LEFT JOIN workspaces w ON w.id = d.workspace_id
      JOIN LATERAL (SELECT count(*)::int AS registered, max(created_at) AS latest FROM story_report_outputs WHERE design_id = d.id) n ON TRUE
      WHERE ${allowed} AND d.deleted_at IS NULL AND (d.doc ? 'storyPoster' OR n.registered > 0)
      ORDER BY n.latest DESC NULLS LAST, d.updated_at DESC, d.id LIMIT 200`, [user.id, owner],
  );
}

export async function getStoryReport(user: ReportUser, designId: string, requestedPage = 1): Promise<{ title: string; registered: number; variants: number; recentCount: number; page: number; pages: number; offset: number; rows: StoryReportRow[] } | null> {
  if (!UUID.test(designId)) return null;
  const values = [user.id, isPanelOwner(user), designId];
  return transaction(async db => {
    const info = await db.query<{ title: string; registered: number; variants: number; recentCount: number }>(
      `SELECT d.title,n.registered,n.variants,n."recentCount" FROM designs d
       JOIN LATERAL (SELECT count(*)::int AS registered, count(DISTINCT o.lines)::int AS variants,
          count(*) FILTER (WHERE o.created_at >= $4)::int AS "recentCount"
          FROM story_report_outputs o WHERE o.design_id=d.id) n ON TRUE
       WHERE ${allowed} AND d.id=$3 AND d.deleted_at IS NULL
       AND (d.doc ? 'storyPoster' OR EXISTS (SELECT 1 FROM story_report_outputs o WHERE o.design_id=d.id))`, [...values, Date.now() - 7 * 86_400_000],
    );
    if (!info.rows[0]) return null;
    const limit = 50;
    const pages = Math.max(1, Math.ceil(info.rows[0].registered / limit));
    const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
    const offset = (page - 1) * limit;
    const recent = await db.query<StoryReportRow>(
      `SELECT o.id, o.created_at AS "createdAt", o.lines FROM story_report_outputs o JOIN designs d ON d.id=o.design_id
       WHERE ${allowed} AND d.id=$3 AND d.deleted_at IS NULL ORDER BY o.created_at DESC,o.id LIMIT $4 OFFSET $5`, [...values, limit, offset],
    );
    return { ...info.rows[0], page, pages, offset, rows: recent.rows };
  });
}

export async function getStoryReportPoster(user: ReportUser, designId: string, id: string): Promise<DesignDoc | null> {
  if (!UUID.test(designId) || !UUID.test(id)) return null;
  const row = await queryOne<{ poster: DesignDoc }>(
    `SELECT o.poster FROM story_report_outputs o JOIN designs d ON d.id=o.design_id
     WHERE ${allowed} AND d.id=$3 AND d.deleted_at IS NULL AND o.id=$4`, [user.id, isPanelOwner(user), designId, id],
  );
  return row?.poster ?? null;
}
