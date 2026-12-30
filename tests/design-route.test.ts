import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { designRoute } from "@/lib/server/design-route";

const { getCurrentUser, queryOne } = vi.hoisted(() => ({ getCurrentUser: vi.fn(), queryOne: vi.fn() }));
vi.mock("@/lib/server/session", () => ({ getCurrentUser }));
vi.mock("@/lib/server/db", () => ({ queryOne, query: vi.fn(), transaction: vi.fn() }));

const owner = { id: "00000000-0000-4000-8000-000000000001", name: "Owner", email: "owner@example.test" };
const editor = { id: "00000000-0000-4000-8000-000000000002", name: "Editor", email: "editor@example.test" };
const id = "00000000-0000-4000-8000-000000000003";
const context = { params: Promise.resolve({ id }) };
const request = (method = "GET", origin = "http://localhost") =>
  new Request("http://localhost/api/designs/" + id, { method, headers: { host: "localhost", origin } });
const callback = () => vi.fn(async () => Response.json({ ok: true }));

beforeEach(() => {
  vi.stubEnv("POSTERMAKER_OWNER_ID", owner.id);
  getCurrentUser.mockReset().mockResolvedValue(null);
  queryOne.mockReset().mockResolvedValue(null);
});
afterEach(() => vi.unstubAllEnvs());

describe("design route decorator", () => {
  it("denies anonymous users without running the handler", async () => {
    const handler = callback();
    expect((await designRoute("studio", handler)(request(), context)).status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });
  it("checks mutation origin before authentication", async () => {
    const handler = callback();
    expect((await designRoute("studio", handler)(request("POST", "https://other.example"), context)).status).toBe(403);
    expect(getCurrentUser).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });
  it("rejects users without studio permissions", async () => {
    getCurrentUser.mockResolvedValue(editor);
    const handler = callback();
    expect((await designRoute("studio", handler)(request(), context)).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
  });
  it("denies an editor outside the requested design", async () => {
    getCurrentUser.mockResolvedValue(editor);
    queryOne.mockResolvedValueOnce({ exists: 1 }).mockResolvedValueOnce(null);
    const handler = callback();
    expect((await designRoute("studio", handler)(request(), context)).status).toBe(404);
    expect(handler).not.toHaveBeenCalled();
    expect(queryOne.mock.calls[1][1]).toEqual([id, editor.id]);
  });
  it("passes the authenticated editor and all URL parameters", async () => {
    getCurrentUser.mockResolvedValue(editor);
    queryOne.mockResolvedValue({ exists: 1 });
    const handler = vi.fn(async (_request: Request, params: { id: string; versionId: string }, user: typeof editor) =>
      Response.json({ id: params.id, versionId: params.versionId, userId: user.id }));
    const response = await designRoute("studio", handler)(request(), { params: Promise.resolve({ id, versionId: "v1" }) });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id, versionId: "v1", userId: editor.id });
  });
  it("keeps owner-only actions restricted and rejects malformed design IDs", async () => {
    const handler = callback();
    const route = designRoute("owner", handler);
    getCurrentUser.mockResolvedValue(editor);
    expect((await route(request("DELETE"), context)).status).toBe(403);
    expect(handler).not.toHaveBeenCalled();
    getCurrentUser.mockResolvedValue(owner);
    expect((await route(request("DELETE"), { params: Promise.resolve({ id: "invalid" }) })).status).toBe(404);
    expect(handler).not.toHaveBeenCalled();
    expect((await route(request("DELETE"), context)).status).toBe(200);
    expect(handler).toHaveBeenCalledOnce();
    expect(queryOne).not.toHaveBeenCalled();
  });
});
