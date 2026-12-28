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
    const shortcuts = host.querySelector('[aria-label="میان‌برهای ساخت"]')!;
    expect([...shortcuts.querySelectorAll("button, a")].map((item) => item.textContent?.trim())).toEqual(["پوستر", "قالب‌ها", "اندازهٔ دلخواه", "هوش مصنوعی", "ساخت پویش"]);
    expect(shortcuts.querySelector("a")?.getAttribute("href")).toBe("#templates");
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


it("reveals all three template links, including repeated clicks, initial loading and history", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const scroll = vi.fn();
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = scroll;
  let finish!: (data: { designs: never[] }) => void;
  const pending = new Promise<{ designs: never[] }>(resolve => { finish = resolve; });
  api.mockImplementation((url: string) => url.startsWith("/api/designs?") ? pending : Promise.resolve({ folders: [], workspaces: [] }));
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  const before = location.href;
  history.replaceState(null, "", "#templates");
  try {
    await act(async () => root.render(createElement(Dashboard, { user: { name: "Test", email: "test@example.com" } })));
    await frame();
    const gallery = host.querySelector("#templates");
    expect(document.activeElement).toBe(gallery);
    scroll.mockClear();
    await act(async () => finish({ designs: [] }));
    await frame();
    expect(scroll.mock.contexts.at(-1)).toBe(gallery);
    const links = host.querySelectorAll<HTMLAnchorElement>('a[href="#templates"]');
    expect(links).toHaveLength(3);
    history.replaceState(null, "", "#designs");
    const count = history.length;
    for (const link of links) {
      link.focus();
      scroll.mockClear();
      await act(async () => link.click());
      expect(location.hash).toBe("#templates");
      expect(scroll.mock.contexts.at(-1)).toBe(gallery);
      expect(document.activeElement).toBe(gallery);
    }
    expect(history.length).toBe(count + 1);
    history.replaceState(null, "", "#designs");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await frame();
    expect(document.activeElement).toBe(host.querySelector("#designs"));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    history.replaceState(null, "", before);
    HTMLElement.prototype.scrollIntoView = original;
    vi.unstubAllGlobals();
  }
});
