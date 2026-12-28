import { clientIp, HttpError, json, rateLimit, readJson, route } from "@/lib/server/http";
import { loginSchema } from "@/lib/server/schemas";
import { setSessionCookie } from "@/lib/server/session";
import { authenticate, createSession, EmailNotVerifiedError } from "@/lib/server/users";

export const POST = route(async (request) => {
  const body = await readJson(request, loginSchema, 10_000);
  rateLimit(`login:${clientIp(request)}`, 30, 15 * 60 * 1000);
  rateLimit(`login:${body.email}`, 10, 15 * 60 * 1000);
  let user;
  try {
    user = await authenticate(body.email, body.password);
  } catch (error) {
    if (error instanceof EmailNotVerifiedError) throw new HttpError(403, error.message);
    throw error;
  }
  if (!user) throw new HttpError(401, "ایمیل یا رمز عبور نادرست است");
  const session = await createSession(user.id);
  await setSessionCookie(session.token, session.expiresAt);
  return json({ user });
});
