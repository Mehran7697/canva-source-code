// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { configureFabric, enlivenSafe } from "@/components/editor/fabric-setup";
import { ELEMENT_CATEGORIES, ICONS } from "@/components/editor/elements";
import type { SerializedObject } from "@/lib/design/types";

describe("poster editor elements", () => {
  it("keeps the existing shapes and line styles as separate categories", () => {
    expect(ELEMENT_CATEGORIES.map(({ id }) => id)).toEqual(["shape", "line", "icon"]);
    expect(ELEMENT_CATEGORIES[0].items.find(({ id }) => id === "circle")?.build(400, 600).type).toBe("Circle");
    expect(ELEMENT_CATEGORIES[1].items.find(({ id }) => id === "dashed")?.build(400, 600).strokeDashArray).toHaveLength(2);
  });

  it.each(ICONS)("inserts and round-trips the $id icon as an editable vector", async (item) => {
    configureFabric();
    const [icon] = await enlivenSafe([item.build(400, 600)], true);
    expect(icon).toMatchObject({ left: 200, top: 300, name: item.label, scaleX: 1.2, scaleY: 1.2, fillRule: "evenodd" });
    expect(icon.width).toBeGreaterThan(0);
    expect(icon.height).toBeGreaterThan(0);
    icon.set("fill", "#7c3aed");
    const [savedIcon] = await enlivenSafe([icon.toObject() as SerializedObject], true);
    expect(savedIcon).toMatchObject({ name: item.label, fill: "#7c3aed", fillRule: "evenodd" });
    expect(savedIcon.toSVG()).toContain("<path");
  });
});

