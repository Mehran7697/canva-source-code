// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { SettingsAccess } from "@/components/dashboard/settings-access";
import type { EventGrant } from "@/lib/server/panel-access";
import type { PanelAccount } from "@/lib/server/panel-users";

const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/lib/api-client", () => mocks);

it("edits only the role of the selected grant and does not save a cancelled edit", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const target: EventGrant = { userId: "test-user", workspaceId: "test-event", role: "viewer" };
  const unrelated: EventGrant = { ...target, workspaceId: "other-event" };
  const changed: EventGrant = { ...target, role: "editor" };
  mocks.api.mockResolvedValueOnce({ grants: [changed, unrelated] });
  const account = { id: target.userId, name: "Test User", email: "example@example.test" } as PanelAccount;
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const row = () => [...host.querySelectorAll("li")].find(item => item.textContent?.includes("Primary event"))!;
  const button = (text: string) => [...row().querySelectorAll("button")].find(item => item.textContent?.trim() === text)!;
  const edit = () => row().querySelector<HTMLButtonElement>("button[aria-label]")!;
  const choose = async (choice: string) => act(async () => {
    const field = row().querySelector("select")!;
    field.value = choice;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });

  try {
    await act(async () => root.render(createElement(SettingsAccess, {
      accounts: [account], events: [{ id: "test-event", name: "Primary event" }, { id: "other-event", name: "Other event" }],
      initialGrants: [target, unrelated],
    })));
    await act(async () => edit().click());
    expect(row().querySelector("select")?.value).toBe("viewer");
    expect(row().querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    await choose("editor");
    await act(async () => row().querySelector<HTMLButtonElement>('button[type="button"]:last-of-type')!.click());
    expect(mocks.api).not.toHaveBeenCalled();
    await act(async () => edit().click());
    await choose("editor");
    await act(async () => row().querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(mocks.api).toHaveBeenCalledExactlyOnceWith("/api/settings/access", { method: "PUT", json: changed });
    expect(row().querySelector("form")).toBeNull();
    expect(edit()).toBeTruthy();
    await act(async () => edit().click());
    expect(row().querySelector("select")?.value).toBe("editor");
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
    mocks.api.mockReset();
  }
});
