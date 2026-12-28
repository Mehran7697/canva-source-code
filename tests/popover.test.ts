// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { Popover } from "@/components/ui/popover";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  { name: "RTL sidebar", placement: "inline", viewport: [1280, 800], x: 1220, y: 740, top: 628, left: 956 },
  { name: "narrow header", placement: "vertical", viewport: [320, 568], x: 4, y: 10, top: 58, left: 8 },
  { name: "near the bottom", placement: "vertical", viewport: [320, 568], x: 276, y: 520, top: 360, left: 56 },
] as const)("keeps the $name menu inside the viewport", async ({ placement, viewport, x, y, top, left }) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(viewport[0]);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (this: Element) {
    return this === document.documentElement ? viewport[1] : 150;
  });
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(150);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(256);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(152);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(x, y, 40, 40));

  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(
      createElement("div", { style: { direction: "rtl", overflow: "hidden" } },
        createElement(Popover, {
          role: "menu", label: "Test menu", align: "end", placement,
          trigger: ({ open, toggle }) => createElement("button", { "aria-expanded": open, onClick: toggle }, "Open"),
          children: createElement("button", { role: "menuitem" }, "Action"),
        }),
      ),
    ));
    const trigger = host.querySelector("button")!;
    // jsdom does not inherit the CSS direction on computed styles.
    trigger.parentElement!.style.direction = "rtl";
    await act(async () => trigger.click());
    const menu = document.body.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.parentElement).toBe(document.body);
    expect(menu.dir).toBe("rtl");
    expect(menu.style.left).toBe(left + "px");
    expect(menu.style.top).toBe(top + "px");
    menu.querySelector("button")!.focus();
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
