import { Group, loadSVGFromString } from "fabric";
import { catalogIconSvg, type CatalogIcon } from "./icon-catalog";
import type { EditorEngine } from "./engine";
import { uid } from "./fabric-setup";

export async function insertCatalogIcon(engine: EditorEngine, icon: CatalogIcon, at?: { x: number; y: number }) {
  const page = engine.getState().pages[engine.getState().activePage]?.id;
  const { width, height } = engine.size;
  const parsed = await loadSVGFromString(catalogIconSvg(icon));
  const parts = parsed.objects.filter((object) => object !== null);
  if (!parts.length || parts.length !== parsed.objects.length) throw new Error("آیکون آماده نشد");
  for (const part of parts) part.set({ id: uid(), name: icon.label });
  const group = new Group(parts);
  try {
    const scale = Math.min(width, height) * 0.24 / Math.max(group.width, group.height);
    if (!Number.isFinite(scale) || scale <= 0) throw new Error("اندازهٔ آیکون نامعتبر است");
    const state = engine.getState();
    if (state.pages[state.activePage]?.id !== page) return;
    group.set({ scaleX: scale, scaleY: scale, left: width / 2, top: height / 2, name: icon.label, elementKind: "icon" });
    await engine.addSerialized([{ ...group.toObject(["id", "name", "elementKind"]) }], at);
  } finally {
    group.dispose();
  }
}
