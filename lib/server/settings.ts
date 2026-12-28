import "server-only";
import { notFound } from "next/navigation";
import { queryOne } from "./db";
import { assertPanelOwner } from "./panel-access";
import { isPanelOwner } from "./panel-users";
import { requirePageUser } from "./session";
import type { User } from "./users";

export async function requireSettingsPageOwner(path: string) {
  const user = await requirePageUser(path);
  if (!isPanelOwner(user)) notFound();
  return user;
}

export async function updateOwnerDisplayName(user: Pick<User, "id">, name: string) {
  assertPanelOwner(user);
  return queryOne<Pick<User, "name">>(
    "UPDATE users SET name = $1 WHERE id = $2 AND disabled_at IS NULL RETURNING name",
    [name, user.id],
  );
}

export async function renameManagedWorkspace(user: Pick<User, "id">, id: string, name: string) {
  assertPanelOwner(user);
  return queryOne<{ id: string; name: string }>("UPDATE workspaces SET name = $1 WHERE id = $2 RETURNING id, name", [name, id]);
}
