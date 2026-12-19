// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { Dashboard } from "@/components/dashboard/dashboard";

const { api, push, params } = vi.hoisted(() => ({ api: vi.fn(), push: vi.fn(), params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useSearchParams: () => params }));
vi.mock("@/lib/api-client", () => ({ api }));
vi.mock("@/components/design-preview", () => ({ DesignPreview: () => null }));
vi.mock("@/components/dashboard/user-menu", () => ({ UserMenu: () => null }));

it("unlocks quick-create and template buttons when returning to the same dashboard", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  let resolveFirst!: (result: { design: { id: string } }) => void;
  const first = new Promise<{ design: { id: string } }>((resolve) => { resolveFirst = resolve; });
  const create = vi.fn().mockReturnValueOnce(first).mockRejectedValueOnce(new Error("create failed")).mockResolvedValueOnce({ design: { id: "design-2" } });
  api.mockImplementation((url: string, options?: { method?: string }) =>
    url === "/api/designs" && options?.method === "POST" ? create() : Promise.resolve({ designs: [], folders: [], workspaces: [] }),
  );
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Dashboard, { user: { name: "Test", email: "test@example.com" } })));
    const poster = [...host.querySelectorAll("button")].find((button) => button.textContent?.trim() === "پوستر")!;
    const template = host.querySelector<HTMLButtonElement>("#templates .grid button")!;
    await act(async () => poster.click());
    expect(poster.disabled).toBe(true);
    expect(template.disabled).toBe(true);
    await act(async () => template.click());
    expect(create).toHaveBeenCalledTimes(1);

    // App Router can retain this mounted dashboard while the editor is open.
    await act(async () => resolveFirst({ design: { id: "design-1" } }));
    expect(push).toHaveBeenLastCalledWith("/design/design-1");
    expect(poster.disabled).toBe(false);
    expect(template.disabled).toBe(false);

    await act(async () => template.click());
    expect(template.disabled).toBe(false);
    expect(host.textContent).toContain("create failed");
    await act(async () => template.click());
    expect(push).toHaveBeenLastCalledWith("/design/design-2");
    expect(host.textContent).not.toContain("create failed");
    expect(template.disabled).toBe(false);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
