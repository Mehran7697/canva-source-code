import "server-only";
import { query, queryOne, transaction } from "./db";
import { HttpError, requireApiUser } from "./http";
import { isPanelOwner } from "./panel-users";
import type { User } from "./users";

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export type EventScope = { id: string; name: string };
export type EventRole = "editor" | "viewer";
export type EventGrant = { userId: string; workspaceId: string; role: EventRole };

export function assertPanelOwner(user: Pick<User, "id">) {
  if (!isPanelOwner(user)) throw new HttpError(403, "این عملیات فقط برای مالک پوسترساز مجاز است.");
}

export async function requirePanelOwner() {
  const user = await requireApiUser();
  assertPanelOwner(user);
  return user;
}

export async function listEditableEvents(user: Pick<User, "id">): Promise<EventScope[]> {
  return query<EventScope>(
    `SELECT w.id, w.name FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id
     WHERE m.user_id = $1 AND m.role = 'editor' ORDER BY lower(w.name), w.id`, [user.id],
  );
}

export async function listReportEvents(user: Pick<User, "id">): Promise<EventScope[]> {
  return isPanelOwner(user)
    ? query<EventScope>("SELECT id, name FROM workspaces ORDER BY lower(name), id")
    : query<EventScope>(`SELECT w.id, w.name FROM workspaces w JOIN workspace_report_members r ON r.workspace_id = w.id
       WHERE r.user_id = $1 ORDER BY lower(w.name), w.id`, [user.id]);
}

export async function hasStudioAccess(user: Pick<User, "id">): Promise<boolean> {
  return isPanelOwner(user) || !!await queryOne("SELECT 1 FROM workspace_members WHERE user_id = $1 AND role = 'editor' LIMIT 1", [user.id]);
}

export async function requireStudioUser() {
  const user = await requireApiUser();
  if (!await hasStudioAccess(user)) throw new HttpError(403, "این حساب به ویرایشگر دسترسی ندارد.");
  return user;
}

export async function assertStudioWorkspace(user: Pick<User, "id">, workspaceId?: string | null) {
  if (isPanelOwner(user)) return;
  if (!workspaceId || !UUID.test(workspaceId) || !await queryOne(
    "SELECT 1 FROM workspace_members WHERE workspace_id = $1 AND user_id = $2 AND role = 'editor'", [workspaceId, user.id],
  )) throw new HttpError(403, "دسترسی ویرایش برای این فضای کاری داده نشده است.");
}

export async function canOpenStudioDesign(user: Pick<User, "id">, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  return isPanelOwner(user) || !!await queryOne(
    `SELECT 1 FROM designs d JOIN workspace_members m ON m.workspace_id = d.workspace_id
     WHERE d.id = $1 AND d.deleted_at IS NULL AND m.user_id = $2 AND m.role = 'editor'`, [id, user.id],
  );
}

export async function assertStudioDesign(user: Pick<User, "id">, id: string) {
  if (!await canOpenStudioDesign(user, id)) throw new HttpError(404, "طرح پیدا نشد.");
}

export async function listEventGrants(owner: Pick<User, "id">): Promise<EventGrant[]> {
  assertPanelOwner(owner);
  return query<EventGrant>(
    `SELECT user_id AS "userId", workspace_id AS "workspaceId", 'editor' AS role FROM workspace_members WHERE role = 'editor'
     UNION ALL SELECT user_id, workspace_id, 'viewer' FROM workspace_report_members ORDER BY 2, 1`,
  );
}

export async function setEventGrant(owner: Pick<User, "id">, input: { userId: string; workspaceId: string; role: EventRole | null }): Promise<void> {
  assertPanelOwner(owner);
  const { userId, workspaceId, role } = input;
  if (!UUID.test(userId) || !UUID.test(workspaceId)) throw new HttpError(404, "کاربر یا فضای کاری پیدا نشد.");
  if (userId.toLowerCase() === owner.id.toLowerCase()) throw new HttpError(403, "دسترسی مالک از اینجا تغییر نمی‌کند.");
  await transaction(async db => {
    const target = await db.query("SELECT 1 FROM users WHERE id = $1 FOR UPDATE", [userId]);
    const space = await db.query("SELECT 1 FROM workspaces WHERE id = $1 FOR KEY SHARE", [workspaceId]);
    if (!target.rowCount || !space.rowCount) throw new HttpError(404, "کاربر یا فضای کاری پیدا نشد.");
    await db.query("DELETE FROM workspace_members WHERE user_id = $1 AND workspace_id = $2", [userId, workspaceId]);
    await db.query("DELETE FROM workspace_report_members WHERE user_id = $1 AND workspace_id = $2", [userId, workspaceId]);
    if (role === "editor") {
      await db.query("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES ($1, $2, 'editor', $3)", [workspaceId, userId, Date.now()]);
    } else if (role === "viewer") {
      await db.query("INSERT INTO workspace_report_members (workspace_id, user_id) VALUES ($1, $2)", [workspaceId, userId]);
    }
  });
}
