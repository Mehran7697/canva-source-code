import "server-only";
import { randomUUID } from "node:crypto";
import { query, queryOne, transaction } from "./db";
import { HttpError } from "./http";
import { hashPassword } from "./passwords";
import type { User } from "./users";

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export type PanelAccount = Pick<User, "id" | "name" | "email"> & { active: boolean; owner: boolean };

export function isPanelOwner(user: Pick<User, "id">): boolean {
  const id = process.env.POSTERMAKER_OWNER_ID?.trim().toLowerCase();
  return !!id && UUID.test(id) && user.id.toLowerCase() === id;
}

function assertOwner(user: Pick<User, "id">) {
  if (!isPanelOwner(user)) throw new HttpError(403, "مدیریت کاربران فقط برای مالک پوسترساز مجاز است.");
}

const columns = "id, name, email, (disabled_at IS NULL) AS active";

export async function listPanelAccounts(owner: Pick<User, "id">): Promise<PanelAccount[]> {
  assertOwner(owner);
  const rows = await query<Omit<PanelAccount, "owner">>(
    `SELECT ${columns} FROM users ORDER BY (id = $1) DESC, lower(name), id`, [owner.id],
  );
  return rows.map(row => ({ ...row, owner: row.id === owner.id }));
}

export async function createPanelAccount(owner: Pick<User, "id">, input: { name: string; email: string; password: string }): Promise<PanelAccount> {
  assertOwner(owner);
  const hash = await hashPassword(input.password);
  try {
    const row = await queryOne<Omit<PanelAccount, "owner">>(
      `INSERT INTO users (id, name, email, password_hash, created_at, email_verified_at)
       VALUES ($1, $2, $3, $4, $5, $5) RETURNING ${columns}`,
      [randomUUID(), input.name, input.email, hash, Date.now()],
    );
    if (!row) throw new Error("Missing provisioned account");
    return { ...row, owner: false };
  } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new HttpError(409, "برای این ایمیل قبلاً حساب ساخته شده است.");
    throw error;
  }
}

export async function setPanelAccountActive(owner: Pick<User, "id">, id: string, active: boolean): Promise<PanelAccount> {
  assertOwner(owner);
  if (!UUID.test(id)) throw new HttpError(404, "کاربر پیدا نشد.");
  if (id.toLowerCase() === owner.id.toLowerCase()) throw new HttpError(403, "حساب مالک را نمی‌توان غیرفعال کرد.");
  return transaction(async client => {
    const { rows } = await client.query<Omit<PanelAccount, "owner">>(
      `UPDATE users SET disabled_at = $1 WHERE id = $2 AND id <> $3 RETURNING ${columns}`,
      [active ? null : Date.now(), id, owner.id],
    );
    if (!rows[0]) throw new HttpError(404, "کاربر پیدا نشد.");
    if (!active) {
      await client.query("DELETE FROM sessions WHERE user_id = $1", [id]);
      await client.query("DELETE FROM email_tokens WHERE user_id = $1", [id]);
    }
    return { ...rows[0], owner: false };
  });
}
