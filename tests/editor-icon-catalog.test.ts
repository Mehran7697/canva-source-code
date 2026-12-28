// @vitest-environment jsdom
import { loadSVGFromString } from "fabric";
import { describe, expect, it, vi } from "vitest";
import { catalogIconSvg, findCatalogIcon, ICON_GROUPS, matchesCatalogIcon } from "@/components/editor/icon-catalog";
import { insertCatalogIcon } from "@/components/editor/insert-catalog-icon";
import type { EditorEngine } from "@/components/editor/engine";
import { configureFabric, enlivenSafe } from "@/components/editor/fabric-setup";

describe("categorized poster icons", () => {
  it("provides at least 200 unique vectors from two packs and supports Persian and English search", () => {
    const all = ICON_GROUPS.flatMap(({ items }) => items);
    expect(ICON_GROUPS).toHaveLength(12);
    expect(all.length).toBeGreaterThanOrEqual(200);
    expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
    expect(new Set(all.map(({ pack }) => pack))).toEqual(new Set(["lucide", "bootstrap"]));
    const book = findCatalogIcon("lucide-book-open")!;
    expect(matchesCatalogIcon(book, "کتاب", "آموزش")).toBe(true);
    expect(matchesCatalogIcon(book, "book-open", "آموزش")).toBe(true);
    expect(matchesCatalogIcon(book, "خورشید", "آموزش")).toBe(false);
  });

  it("loads every bundled SVG as native editable shapes", async () => {
    const all = ICON_GROUPS.flatMap(({ items }) => items);
    for (const icon of all) {
      const parsed = await loadSVGFromString(catalogIconSvg(icon));
      expect(parsed.objects.length, icon.id).toBeGreaterThan(0);
      expect(parsed.objects.every(Boolean), icon.id).toBe(true);
      for (const shape of parsed.objects) shape?.dispose();
    }
  });

  it.each(["lucide-book-open", "bootstrap-backpack-fill"])("inserts %s as a restorable group at the drop point", async (id) => {
    configureFabric();
    const addSerialized = vi.fn(async () => {});
    const engine = { size: { width: 400, height: 600 }, getState: () => ({ activePage: 0, pages: [{ id: "p1" }] }), addSerialized } as unknown as EditorEngine;
    const icon = findCatalogIcon(id)!;
    await insertCatalogIcon(engine, icon, { x: 70, y: 120 });
    expect(addSerialized).toHaveBeenCalledWith(
      [expect.objectContaining({ type: "Group", name: icon.label, left: 200, top: 300 })],
      { x: 70, y: 120 },
    );
    const [[objects]] = vi.mocked(engine.addSerialized).mock.calls;
    const [reopened] = await enlivenSafe(objects, true);
    expect(reopened.name).toBe(icon.label);
  });
});

