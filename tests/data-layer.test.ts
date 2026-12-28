import { getParticipantCount, publicParticipantCount, registerParticipant } from "@/lib/server/participant-counter";
import { PARTICIPANT_COUNTER_TOKEN } from "@/lib/design/participant-counter";
import { getStoryReport, getStoryReportPoster, listStoryReports, registerStoryOutput } from "@/lib/server/story-reports";
import { createStoryPoster } from "@/lib/design/story-poster";
import { renameManagedWorkspace, updateOwnerDisplayName } from "@/lib/server/settings";
import { assertPanelOwner, assertStudioWorkspace, canOpenStudioDesign, hasStudioAccess, listEditableEvents, listEventGrants, listReportEvents, setEventGrant } from "@/lib/server/panel-access";
import { randomBytes } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Pool } from "pg";
import { createPool, migrate, setPoolForTesting } from "@/lib/server/db";
import { authenticate, consumeEmailToken, createSession, createUser, deleteSession, EmailNotVerifiedError, EmailTakenError, getUserBySessionToken, issueEmailToken } from "@/lib/server/users";
import {
  createDesign,
  createFolder,
  createVersion,
  deleteDesign,
  deleteFolder,
  DesignConflictError,
  disableSharing,
  duplicateDesign,
  enableSharing,
  getDesign,
  getDesignStatus,
  getDesignByShareToken,
  getVersionDoc,
  listDesigns,
  listFolders,
  listVersions,
  MAX_VERSIONS,
  purgeDesign,
  restoreDesign,
  updateDesign,
} from "@/lib/server/designs";
import { deleteUpload, getUploadData, listUploads, saveUpload, UploadError } from "@/lib/server/uploads";
import { blankDoc } from "@/lib/design/types";
import { createGuidedEvent } from "@/lib/design/guided-event";
import { getBrandKit, saveBrandKit } from "@/lib/server/brand-kit";
import { addComment, deleteComment, listComments } from "@/lib/server/comments";
import { createPanelAccount, isPanelOwner, listPanelAccounts, setPanelAccountActive } from "@/lib/server/panel-users";
import { addMember, createWorkspace, listMembers, listWorkspaces, removeMember } from "@/lib/server/workspaces";
import { claimProviderQuota } from "@/lib/server/provider-quota";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 10, 0, 0, 0, 10]);

// These tests need a real PostgreSQL database (TEST_DATABASE_URL in .env).
// Each test runs in its own throwaway schema, dropped afterwards.
const TEST_URL = process.env.TEST_DATABASE_URL;
let available = false;
if (TEST_URL) {
  const probe = new Pool({ connectionString: TEST_URL, connectionTimeoutMillis: 3000 });
  try {
    await probe.query("SELECT 1");
    available = true;
  } catch (err) {
    console.warn(`Skipping data-layer tests: cannot connect to TEST_DATABASE_URL (${(err as Error).message}). Run scripts/setup-local-db.sh.`);
  } finally {
    await probe.end();
  }
} else {
  console.warn("Skipping data-layer tests: TEST_DATABASE_URL is not set.");
}

const admin = available ? new Pool({ connectionString: TEST_URL }) : null;
let current: { schema: string; pool: Pool } | null = null;

async function dropCurrent() {
  if (!current || !admin) return;
  await current.pool.end();
  await admin.query(`DROP SCHEMA IF EXISTS ${current.schema} CASCADE`);
  current = null;
}

beforeEach(async () => {
  if (!admin || !TEST_URL) return;
  await dropCurrent();
  const schema = `test_${randomBytes(6).toString("hex")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = createPool(TEST_URL, { schema });
  await migrate(pool);
  setPoolForTesting(pool);
  current = { schema, pool };
});

afterAll(async () => {
  await dropCurrent();
  await admin?.end();
});

describe.skipIf(!available)("data layer (PostgreSQL)", () => {
  it("lists saved guided campaigns separately without duplicating or exposing other workspaces", async () => {
    const owner = await createUser("campaign-owner@example.test", "Owner", "password123");
    const outsider = await createUser("campaign-other@example.test", "Other", "password123");
    const workspace = await createWorkspace(owner.id, "Campaign event");
    const poster = await createDesign(owner.id, "Poster", blankDoc(900, 1200));
    const campaign = await createDesign(owner.id, "Campaign", createGuidedEvent());
    const teamCampaign = await createDesign(owner.id, "Team", createGuidedEvent(), null, workspace.id);
    await createDesign(outsider.id, "Other", createGuidedEvent());
    expect((await listDesigns(owner.id, undefined, "campaigns")).map(d => d.id)).toEqual([campaign.id]);
    expect(new Set((await listDesigns(owner.id)).map(d => d.id))).toEqual(new Set([poster.id, campaign.id]));
    expect((await listDesigns(owner.id, undefined, "campaigns", undefined, workspace.id)).map(d => d.id)).toEqual([teamCampaign.id]);
    expect(await listDesigns(outsider.id, undefined, "campaigns", undefined, workspace.id)).toEqual([]);
    expect(await updateDesign(owner.id, campaign.id, { title: "Renamed" })).not.toBeNull();
    expect((await listDesigns(owner.id, undefined, "campaigns"))[0]?.title).toBe("Renamed");
  });
  describe("users and sessions", () => {
    it("verifies email and resets passwords with one-time expiring tokens", async () => {
      const previous = {
        SMTP_URL: process.env.SMTP_URL,
        SMTP_FROM: process.env.SMTP_FROM,
        APP_ORIGIN: process.env.APP_ORIGIN,
      };
      process.env.SMTP_URL = "smtp://localhost:1025";
      process.env.SMTP_FROM = "Lumio <no-reply@example.test>";
      process.env.APP_ORIGIN = "http://localhost:3000";
      try {
        const user = await createUser("verify@example.test", "Verify", "old-password");
        await expect(authenticate(user.email, "old-password")).rejects.toBeInstanceOf(EmailNotVerifiedError);
        const verify = await issueEmailToken(user.email, "verify");
        expect(verify).not.toBeNull();
        expect(await consumeEmailToken(verify!.token, "verify")).toBe(true);
        expect(await consumeEmailToken(verify!.token, "verify")).toBe(false);
        expect(await authenticate(user.email, "old-password")).toEqual(user);

        const session = await createSession(user.id);
        const reset = await issueEmailToken(user.email, "reset");
        expect(reset).not.toBeNull();
        expect(await consumeEmailToken(reset!.token, "reset", "new-password")).toBe(true);
        expect(await consumeEmailToken(reset!.token, "reset", "another-password")).toBe(false);
        expect(await authenticate(user.email, "old-password")).toBeNull();
        expect(await authenticate(user.email, "new-password")).toEqual(user);
        expect(await getUserBySessionToken(session.token)).toBeNull();
      } finally {
        for (const [key, value] of Object.entries(previous)) {
          if (value === undefined) delete process.env[key];
          else process.env[key] = value;
        }
      }
    });
    it("creates users, rejects duplicate emails case-insensitively, authenticates", async () => {
      const u = await createUser("a@example.test", "A", "password123");
      await expect(createUser("A@EXAMPLE.TEST", "A2", "password123")).rejects.toBeInstanceOf(EmailTakenError);
      expect(await authenticate("a@example.test", "password123")).toEqual(u);
      expect(await authenticate("a@example.test", "nope")).toBeNull();
      expect(await authenticate("missing@example.test", "password123")).toBeNull();
    });

    it("resolves, expires and revokes sessions", async () => {
      const u = await createUser("s@example.test", "S", "password123");
      const { token } = await createSession(u.id);
      expect((await getUserBySessionToken(token))?.id).toBe(u.id);
      expect(await getUserBySessionToken(token + "x")).toBeNull();
      vi.useFakeTimers({ now: Date.now() + 31 * 24 * 60 * 60 * 1000, toFake: ["Date"] });
      expect(await getUserBySessionToken(token)).toBeNull();
      vi.useRealTimers();
      const second = await createSession(u.id);
      await deleteSession(second.token);
      expect(await getUserBySessionToken(second.token)).toBeNull();
    });

    it("uses the existing email and password without a provider account", async () => {
      const user = await createUser("artist@gmail.com", "Artist", "password123");
      expect(await authenticate(user.email, "password123")).toEqual(user);
    });

  });

  it("only lets the configured owner manage accounts and immediately revokes blocked users' sessions", async () => {
    const owner = await createUser("owner-settings@example.test", "Owner", "password123");
    vi.stubEnv("POSTERMAKER_OWNER_ID", owner.id);
    try {
      expect(isPanelOwner(owner)).toBe(true);
      const input = { name: "Member", email: "member-settings@example.test", password: "approved-pass-12345" };
      const member = await createPanelAccount(owner, input);
      expect(member).toEqual({ id: member.id, name: input.name, email: input.email, active: true, owner: false });
      expect((await listPanelAccounts(owner)).map(user => user.owner)).toEqual([true, false]);
      await expect(listPanelAccounts(member)).rejects.toMatchObject({ status: 403 });
      await expect(createPanelAccount(member, input)).rejects.toMatchObject({ status: 403 });
      await expect(createPanelAccount(owner, input)).rejects.toMatchObject({ status: 409 });
      await expect(setPanelAccountActive(member, owner.id, false)).rejects.toMatchObject({ status: 403 });
      await expect(setPanelAccountActive(owner, owner.id, false)).rejects.toMatchObject({ status: 403 });
      const { token } = await createSession(member.id);
      expect(await getUserBySessionToken(token)).toMatchObject({ id: member.id });
      await setPanelAccountActive(owner, member.id, false);
      expect(await getUserBySessionToken(token)).toBeNull();
      expect(await authenticate(input.email, input.password)).toBeNull();
      expect(await issueEmailToken(input.email, "reset")).toBeNull();
      await expect(createSession(member.id)).rejects.toThrow("Account unavailable");
      await setPanelAccountActive(owner, member.id, true);
      expect(await authenticate(input.email, input.password)).toMatchObject({ id: member.id });
      expect(await getUserBySessionToken(token)).toBeNull();
    } finally { vi.unstubAllEnvs(); }
  });

  it("isolates editor and report viewer capabilities by the assigned event and revokes them", async () => {
    const owner = await createUser("owner-roles@example.test", "Owner", "password123");
    vi.stubEnv("POSTERMAKER_OWNER_ID", owner.id);
    try {
      const guest = await createUser("scoped@example.test", "Scoped", "password123");
      const eventA = await createWorkspace(owner.id, "Father day");
      const eventB = await createWorkspace(owner.id, "Book festival");
      const first = await createDesign(owner.id, "A poster", blankDoc(100, 100), null, eventA.id);
      const other = await createDesign(owner.id, "B poster", blankDoc(100, 100), null, eventB.id);
      expect(await hasStudioAccess(guest)).toBe(false);
      expect(await listReportEvents(guest)).toEqual([]);
      expect(() => assertPanelOwner(guest)).toThrow();
      await expect(setEventGrant(guest, { userId: guest.id, workspaceId: eventA.id, role: "editor" })).rejects.toMatchObject({ status: 403 });
      await expect(setEventGrant(owner, { userId: owner.id, workspaceId: eventA.id, role: "viewer" })).rejects.toMatchObject({ status: 403 });
      await setEventGrant(owner, { userId: guest.id, workspaceId: eventA.id, role: "editor" });
      expect((await listEditableEvents(guest)).map(e => e.id)).toEqual([eventA.id]);
      expect(await hasStudioAccess(guest)).toBe(true);
      expect(await canOpenStudioDesign(guest, first.id)).toBe(true);
      expect(await canOpenStudioDesign(guest, other.id)).toBe(false);
      await expect(assertStudioWorkspace(guest, eventB.id)).rejects.toMatchObject({ status: 403 });
      await expect(assertStudioWorkspace(guest, null)).rejects.toMatchObject({ status: 403 });
      expect(await updateDesign(guest.id, first.id, { title: "Allowed edit" })).not.toBeNull();
      await setEventGrant(owner, { userId: guest.id, workspaceId: eventB.id, role: "viewer" });
      expect((await listReportEvents(guest)).map(e => e.id)).toEqual([eventB.id]);
      expect(await canOpenStudioDesign(guest, other.id)).toBe(false);
      expect(await updateDesign(guest.id, other.id, { title: "Not permitted" })).toBeNull();
      await setEventGrant(owner, { userId: guest.id, workspaceId: eventA.id, role: "viewer" });
      expect(await hasStudioAccess(guest)).toBe(false);
      expect(await canOpenStudioDesign(guest, first.id)).toBe(false);
      expect((await listEventGrants(owner)).map(g => g.role)).toEqual(["viewer", "viewer"]);
      await setEventGrant(owner, { userId: guest.id, workspaceId: eventB.id, role: null });
      expect((await listReportEvents(guest)).map(e => e.id)).toEqual([eventA.id]);
    } finally { vi.unstubAllEnvs(); }
  });

  it("only lets the owner edit the display name and rename a workspace without changing access", async () => {
    const owner = await createUser("settings-owner@example.test", "Owner", "password123");
    const editor = await createUser("settings-editor@example.test", "Editor", "password123");
    vi.stubEnv("POSTERMAKER_OWNER_ID", owner.id);
    try {
      const workspace = await createWorkspace(owner.id, "Old event name");
      await setEventGrant(owner, { userId: editor.id, workspaceId: workspace.id, role: "editor" });
      await expect(updateOwnerDisplayName(editor, "Unauthorized")).rejects.toMatchObject({ status: 403 });
      await expect(renameManagedWorkspace(editor, workspace.id, "Unauthorized")).rejects.toMatchObject({ status: 403 });
      expect(await updateOwnerDisplayName(owner, "New owner name")).toEqual({ name: "New owner name" });
      expect(await authenticate(owner.email, "password123")).toEqual({ ...owner, name: "New owner name" });
      expect(await renameManagedWorkspace(owner, workspace.id, "New event name")).toEqual({ id: workspace.id, name: "New event name" });
      expect(await listEditableEvents(editor)).toEqual([{ id: workspace.id, name: "New event name" }]);
    } finally { vi.unstubAllEnvs(); }
  });

  it("reports actual story completions once and only exposes downloads to an authorized report viewer", async () => {
    const owner = await createUser("owner-story-report@example.test", "Owner", "password123");
    vi.stubEnv("POSTERMAKER_OWNER_ID", owner.id);
    try {
      const viewer = await createUser("viewer-story-report@example.test", "Viewer", "password123");
      const stranger = await createUser("other-story-report@example.test", "Other", "password123");
      const event = await createWorkspace(owner.id, "Story event");
      const other = await createWorkspace(owner.id, "Other event");
      const source = createStoryPoster();
      const design = await createDesign(owner.id, "Story test", source, null, event.id);
      const token = await enableSharing(owner.id, design.id);
      expect(token).toBeTruthy();
      await setEventGrant(owner, { userId: viewer.id, workspaceId: event.id, role: "viewer" });
      await setEventGrant(owner, { userId: stranger.id, workspaceId: other.id, role: "viewer" });
      const id = "95442f07-0945-4db4-bcf9-ebd946be4c1d";
      const request = { id, revision: 0, choices: [0, 0, 0, 0] };
      expect(await getStoryReport(viewer, design.id)).toMatchObject({ registered: 0, rows: [] });
      expect(await registerStoryOutput(token!, request)).toBe(true);
      expect(await registerStoryOutput(token!, request)).toBe(false);
      await expect(registerStoryOutput(token!, {...request, choices: [0, 0, 0, 4]})).rejects.toMatchObject({ status: 400 });
      const report = await getStoryReport(viewer, design.id);
      expect(report).toMatchObject({ registered: 1, variants: 1, recentCount: 1 });
      expect(report?.rows[0].lines).toHaveLength(4);
      const poster = await getStoryReportPoster(viewer, design.id, id);
      expect(poster?.pages.map(page => page.id)).toEqual([source.storyPoster?.pageId]);
      expect(poster?.pages[0].objects.some(object => object.clickTarget || object.posterFieldId)).toBe(false);
      expect(await getStoryReport(stranger, design.id)).toBeNull();
      expect(await getStoryReportPoster(stranger, design.id, id)).toBeNull();
      expect(await listStoryReports(stranger)).toHaveLength(0);
      expect((await listStoryReports(viewer))[0]).toMatchObject({ registered: 1, sharePath: null });
      expect((await listStoryReports(owner))[0].sharePath).toMatch(/^\/s\//);
      await setEventGrant(owner, { userId: viewer.id, workspaceId: event.id, role: null });
      expect(await getStoryReportPoster(viewer, design.id, id)).toBeNull();
      await disableSharing(owner.id, design.id);
      await expect(registerStoryOutput(token!, request)).rejects.toMatchObject({ status: 404 });
      expect((await getStoryReport(owner, design.id))?.registered).toBe(1);
    } finally { vi.unstubAllEnvs(); }
  });

  describe("designs", () => {
    it("shares revision status and enforces provider budgets across requests", async () => {
      const owner = await createUser("quota@example.test", "Owner", "password123");
      const design = await createDesign(owner.id, "Draft", blankDoc(100, 100));
      expect(await getDesignStatus(owner.id, design.id)).toEqual({ revision: 0, title: "Draft" });
      await updateDesign(owner.id, design.id, { doc: blankDoc(200, 200) });
      expect((await getDesignStatus(owner.id, design.id))?.revision).toBe(1);
      expect(await claimProviderQuota(owner.id, "ai-image", 2)).toBe(true);
      expect(await claimProviderQuota(owner.id, "ai-image", 2)).toBe(true);
      expect(await claimProviderQuota(owner.id, "ai-image", 2)).toBe(false);
      expect(await claimProviderQuota(owner.id, "ai-layout", 1)).toBe(true);
    });
    it("shares workspace designs with editors and read-only viewers", async () => {
      const owner = await createUser("team-owner@example.test", "Owner", "password123");
      const editor = await createUser("team-editor@example.test", "Editor", "password123");
      const viewer = await createUser("team-viewer@example.test", "Viewer", "password123");
      const outsider = await createUser("team-outsider@example.test", "Outsider", "password123");
      const workspace = await createWorkspace(owner.id, "Studio");
      expect(await listWorkspaces(owner.id)).toEqual([workspace]);
      expect(await addMember(outsider.id, workspace.id, editor.email, "editor")).toBeNull();
      expect(await addMember(owner.id, workspace.id, editor.email, "editor")).toMatchObject({ role: "editor" });
      expect(await addMember(owner.id, workspace.id, viewer.email, "viewer")).toMatchObject({ role: "viewer" });
      expect(await listMembers(owner.id, workspace.id)).toHaveLength(3);
      const design = await createDesign(owner.id, "Team poster", blankDoc(100, 100), null, workspace.id);
      expect(await listDesigns(owner.id)).toHaveLength(0);
      expect(await listDesigns(editor.id, undefined, "active", undefined, workspace.id)).toHaveLength(1);
      expect(await getDesign(viewer.id, design.id)).not.toBeNull();
      expect(await getDesign(outsider.id, design.id)).toBeNull();
      expect(await updateDesign(viewer.id, design.id, { title: "Not allowed" })).toBeNull();
      expect(await updateDesign(editor.id, design.id, { title: "Edited" })).not.toBeNull();
      expect(await removeMember(owner.id, workspace.id, owner.id)).toBe(false);
      expect(await removeMember(owner.id, workspace.id, editor.id)).toBe(true);
      expect(await getDesign(editor.id, design.id)).toBeNull();
    });
    it("shares page comments and limits deletion to the design owner", async () => {
      const owner = await createUser("comments@example.test", "Owner", "password123");
      const stranger = await createUser("comment-stranger@example.test", "Stranger", "password123");
      const design = await createDesign(owner.id, "Review", blankDoc(100, 100));
      expect(await listComments("invalid")).toBeNull();
      const token = (await enableSharing(owner.id, design.id))!;
      expect(await addComment(token, "Reviewer", "Looks good", 1)).toBeNull();
      const comment = await addComment(token, "Reviewer", "Looks good", 0);
      expect(comment).not.toBeNull();
      expect(await listComments(token)).toEqual([comment]);
      expect(await deleteComment(stranger.id, comment!.id)).toBe(false);
      expect(await deleteComment(owner.id, comment!.id)).toBe(true);
      expect(await listComments(token)).toEqual([]);
      await disableSharing(owner.id, design.id);
      expect(await addComment(token, "Reviewer", "Late", 0)).toBeNull();
    });
    it("stores a reusable brand kit and rejects another user's logo", async () => {
      const owner = await createUser("brand@example.test", "Brand", "password123");
      const stranger = await createUser("other-brand@example.test", "Other", "password123");
      expect(await getBrandKit(owner.id)).toMatchObject({ colors: [], fontFamily: "Inter", logoUploadId: null });
      const image = await saveUpload(owner.id, "logo.png", PNG);
      expect(await saveBrandKit(stranger.id, { colors: ["#7d2ae8"], fontFamily: "Poppins", logoUploadId: image.id })).toBeNull();
      expect(await saveBrandKit(owner.id, { colors: ["#7d2ae8"], fontFamily: "Poppins", logoUploadId: image.id })).toMatchObject({
        colors: ["#7d2ae8"], fontFamily: "Poppins", logoUrl: image.url,
      });
    });
    it("organizes favourites and folders and restores designs from trash", async () => {
      const owner = await createUser("organize@example.test", "Owner", "password123");
      const stranger = await createUser("stranger@example.test", "Stranger", "password123");
      const folder = await createFolder(owner.id, "Campaigns");
      const design = await createDesign(owner.id, "Launch", blankDoc(100, 100));
      expect(await updateDesign(stranger.id, design.id, { favourite: true, folderId: folder.id })).toBeNull();
      expect(await updateDesign(owner.id, design.id, { favourite: true, folderId: folder.id })).not.toBeNull();
      expect(await listDesigns(owner.id, undefined, "favourites")).toHaveLength(1);
      expect(await listDesigns(owner.id, undefined, "active", folder.id)).toHaveLength(1);
      expect(await listFolders(owner.id)).toEqual([folder]);
      expect(await deleteDesign(owner.id, design.id)).toBe(true);
      expect(await getDesign(owner.id, design.id)).toBeNull();
      expect(await listDesigns(owner.id)).toHaveLength(0);
      expect(await listDesigns(owner.id, undefined, "trash")).toHaveLength(1);
      expect(await restoreDesign(stranger.id, design.id)).toBe(false);
      expect(await restoreDesign(owner.id, design.id)).toBe(true);
      expect(await getDesign(owner.id, design.id)).not.toBeNull();
      expect(await deleteFolder(owner.id, folder.id)).toBe(true);
      expect((await getDesign(owner.id, design.id))?.folderId).toBeNull();
      expect(await deleteDesign(owner.id, design.id)).toBe(true);
      expect(await purgeDesign(owner.id, design.id)).toBe(true);
      expect(await restoreDesign(owner.id, design.id)).toBe(false);
    });
    it("isolates designs by owner", async () => {
      const alice = await createUser("alice@example.test", "Alice", "password123");
      const bob = await createUser("bob@example.test", "Bob", "password123");
      const d = await createDesign(alice.id, "Poster", blankDoc(100, 200));
      expect(await getDesign(bob.id, d.id)).toBeNull();
      expect(await updateDesign(bob.id, d.id, { title: "hacked" })).toBeNull();
      expect(await deleteDesign(bob.id, d.id)).toBe(false);
      expect(await duplicateDesign(bob.id, d.id)).toBeNull();
      expect(await enableSharing(bob.id, d.id)).toBeNull();
      expect(await listVersions(bob.id, d.id)).toBeNull();
      expect(await listDesigns(bob.id)).toHaveLength(0);
      expect((await getDesign(alice.id, d.id))?.title).toBe("Poster");
      expect(await getDesign(alice.id, "not-a-uuid")).toBeNull();
    });

    it("updates, searches, duplicates and deletes", async () => {
      const u = await createUser("d@example.test", "D", "password123");
      const d = await createDesign(u.id, "100% Summer_sale", blankDoc(100, 100));
      await createDesign(u.id, "Other", blankDoc(100, 100));
      expect(await listDesigns(u.id, "100%")).toHaveLength(1);
      expect(await listDesigns(u.id, "_")).toHaveLength(1);
      await updateDesign(u.id, d.id, { title: "Renamed", doc: blankDoc(300, 400) });
      const after = (await getDesign(u.id, d.id))!;
      expect(after).toMatchObject({ title: "Renamed", width: 300, height: 400 });
      const copy = (await duplicateDesign(u.id, d.id))!;
      expect(copy.title).toBe("Renamed (copy)");
      expect(await deleteDesign(u.id, d.id)).toBe(true);
      expect(await getDesign(u.id, d.id)).toBeNull();
    });

    it("checkpoints the previous state and caps history", async () => {
      const u = await createUser("v@example.test", "V", "password123");
      const d = await createDesign(u.id, "V", blankDoc(100, 100));
      await updateDesign(u.id, d.id, { doc: blankDoc(200, 200) });
      const versions = (await listVersions(u.id, d.id))!;
      expect(versions).toHaveLength(1);
      expect((await getVersionDoc(u.id, d.id, versions[0].id))?.width).toBe(100);
      // Second save within the interval does not add another checkpoint.
      await updateDesign(u.id, d.id, { doc: blankDoc(300, 300) });
      expect(await listVersions(u.id, d.id)).toHaveLength(1);
      for (let i = 0; i < MAX_VERSIONS + 5; i++) await createVersion(u.id, d.id, `v${i}`);
      expect(await listVersions(u.id, d.id)).toHaveLength(MAX_VERSIONS);
    });

    it("rejects saves based on an outdated version", async () => {
      const u = await createUser("c@example.test", "C", "password123");
      const d = await createDesign(u.id, "C", blankDoc(100, 100));
      const first = (await updateDesign(u.id, d.id, { doc: blankDoc(200, 200) }, 0))!;
      expect(first.revision).toBe(1);
      // A second tab still holding revision 0 must not overwrite.
      await expect(updateDesign(u.id, d.id, { doc: blankDoc(300, 300) }, 0)).rejects.toBeInstanceOf(DesignConflictError);
      expect((await getDesign(u.id, d.id))?.width).toBe(200);
      // Renames don't change the revision, so they never cause false conflicts.
      expect((await updateDesign(u.id, d.id, { title: "Renamed" }))?.revision).toBe(1);
      expect((await updateDesign(u.id, d.id, { doc: blankDoc(300, 300) }, 1))?.revision).toBe(2);
    });

    it("shares and revokes view links", async () => {
      const u = await createUser("sh@example.test", "Sh", "password123");
      const d = await createDesign(u.id, "Shared", blankDoc(100, 100));
      const token = (await enableSharing(u.id, d.id))!;
      expect(token.length).toBeGreaterThanOrEqual(32);
      expect(await enableSharing(u.id, d.id)).toBe(token);
      expect((await getDesignByShareToken(token))?.id).toBe(d.id);
      await disableSharing(u.id, d.id);
      expect(await getDesignByShareToken(token)).toBeNull();
    });
  });

  it("counts unique browsers atomically per event, only on eligible output pages", async () => {
    const u = await createUser("counter@example.test", "Counter", "password123");
    const doc = createStoryPoster();
    doc.pages[0].objects.push({type:"Textbox", text:PARTICIPANT_COUNTER_TOKEN, posterParticipantCounter:true});
    const d1 = await createDesign(u.id, "Counter 1", doc);
    const d2 = await createDesign(u.id, "Counter 2", doc);
    const token = (await enableSharing(u.id,d1.id))!, token2 = (await enableSharing(u.id,d2.id))!;
    const event = {browserId:"11111111-1111-4111-8111-111111111111",revision:0,pageId:doc.storyPoster!.pageId};
    expect(await publicParticipantCount(token)).toBe(0);
    await expect(registerParticipant(token,{...event,pageId:doc.pages[0].id})).rejects.toMatchObject({status:400});
    await expect(registerParticipant(token,{...event,revision:1})).rejects.toMatchObject({status:409});
    expect(await Promise.all([registerParticipant(token,event),registerParticipant(token,event)])).toEqual([1,1]);
    expect(await registerParticipant(token,{...event,browserId:"22222222-2222-4222-8222-222222222222"})).toBe(2);
    expect(await publicParticipantCount(token)).toBe(2);
    expect(await getParticipantCount(d2.id)).toBe(0);
    expect(await registerParticipant(token2,event)).toBe(1);
    expect(await getParticipantCount(d1.id)).toBe(2);
    await disableSharing(u.id,d1.id);
    await expect(registerParticipant(token,event)).rejects.toMatchObject({status:404});
    const plain = await createDesign(u.id, "Plain", createStoryPoster());
    const plainToken=(await enableSharing(u.id,plain.id))!;
    await expect(publicParticipantCount(plainToken)).rejects.toMatchObject({status:404});
  });

  describe("uploads", () => {
    it("stores sniffed images per owner", async () => {
      const u = await createUser("up@example.test", "Up", "password123");
      const other = await createUser("o@example.test", "O", "password123");
      const up = await saveUpload(u.id, "../../etc/passwd.png", PNG);
      expect(up).toMatchObject({ mime: "image/png", width: 10, height: 10 });
      expect(up.name).not.toContain("/");
      expect((await getUploadData(up.id))?.mime).toBe("image/png");
      expect(await listUploads(other.id)).toHaveLength(0);
      expect(await deleteUpload(other.id, up.id)).toBe(false);
      expect(await deleteUpload(u.id, up.id)).toBe(true);
      await expect(saveUpload(u.id, "x.png", new TextEncoder().encode("<svg/>"))).rejects.toBeInstanceOf(UploadError);
      await expect(saveUpload(u.id, "x.png", new Uint8Array())).rejects.toBeInstanceOf(UploadError);
    });
  });
});
