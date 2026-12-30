import "server-only";
import { route } from "./http";
import { assertStudioDesign, requirePanelOwner, requireStudioUser } from "./panel-access";
import type { User } from "./users";

type DesignParams = { id: string };
type DesignAccess = "studio" | "owner";

/** Compose the existing HTTP and design-access checks around a handler.
 * Publishing and sharing have distinct policies and retain their own checks.
 */
export function designRoute<P extends DesignParams>(
  access: DesignAccess,
  handler: (request: Request, params: P, user: User) => Promise<Response>,
) {
  return route(async (request, context: { params: Promise<P> }) => {
    const user = await (access === "owner" ? requirePanelOwner() : requireStudioUser());
    const params = await context.params;
    await assertStudioDesign(user, params.id);
    return handler(request, params, user);
  });
}
