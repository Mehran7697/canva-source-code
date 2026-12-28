import "server-only";
import { createHash } from "node:crypto";
import { queryOne, transaction } from "./db";
import { HttpError } from "./http";
import { hasParticipantCounter, isParticipantResultPage } from "@/lib/design/participant-counter";
import type { DesignDoc } from "@/lib/design/types";

const SHARE = /^[A-Za-z0-9_-]{32}$/;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function getParticipantCount(designId: string): Promise<number> {
  const row = await queryOne<{ count: number }>("SELECT count FROM poster_participant_totals WHERE design_id=$1", [designId]);
  return row?.count ?? 0;
}

export async function publicParticipantCount(token: string): Promise<number> {
  if (!SHARE.test(token)) throw new HttpError(404, "رویداد پیدا نشد.");
  const design = await queryOne<{ id: string; doc: DesignDoc }>("SELECT id,doc FROM designs WHERE share_token=$1 AND deleted_at IS NULL", [token]);
  if (!design || !hasParticipantCounter(design.doc)) throw new HttpError(404, "شمارنده فعال نیست.");
  return getParticipantCount(design.id);
}

export async function registerParticipant(token: string, input: { browserId: string; revision: number; pageId: string }): Promise<number> {
  if (!SHARE.test(token) || !UUID.test(input.browserId) || !Number.isSafeInteger(input.revision) ||
    input.revision < 0 || typeof input.pageId !== "string" || input.pageId.length > 64) throw new HttpError(400, "درخواست نامعتبر است.");
  return transaction(async client => {
    const { rows } = await client.query<{ id: string; revision: number; doc: DesignDoc }>(
      "SELECT id,revision,doc FROM designs WHERE share_token=$1 AND deleted_at IS NULL FOR SHARE", [token]);
    const design = rows[0];
    if (!design || !hasParticipantCounter(design.doc)) throw new HttpError(404, "شمارنده فعال نیست.");
    if (design.revision !== input.revision) throw new HttpError(409, "طرح تغییر کرده است. صفحه را دوباره باز کنید.");
    if (!isParticipantResultPage(design.doc, input.pageId)) throw new HttpError(400, "صفحهٔ خروجی معتبر نیست.");
    // Partition a random browser identifier by event. No names, answers, photos,
    // fingerprints or IP addresses are persisted in the counter.
    const hash = createHash("sha256").update(design.id + ":" + input.browserId.toLowerCase()).digest("hex");
    const inserted = await client.query("INSERT INTO poster_participants(design_id,browser_hash) VALUES($1,$2) ON CONFLICT DO NOTHING",[design.id,hash]);
    if (inserted.rowCount) {
      const {rows: totals} = await client.query<{count: number}>(
        "INSERT INTO poster_participant_totals(design_id,count) VALUES($1,1) ON CONFLICT (design_id) DO UPDATE SET count=poster_participant_totals.count+1 RETURNING count",[design.id]);
      return totals[0].count;
    }
    const {rows: totals} = await client.query<{count: number}>("SELECT count FROM poster_participant_totals WHERE design_id=$1",[design.id]);
    return totals[0]?.count ?? 0;
  });
}
