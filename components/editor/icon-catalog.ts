import { normalizeSearch } from "@/lib/i18n";
import rawCatalog from "./icon-catalog.generated.json";

export type CatalogIcon = { id: string; label: string; pack: "lucide" | "bootstrap"; markup: string };

export const ICON_GROUPS = rawCatalog.map(({ id, label, items }) => ({
  id, label,
  items: items.map(([id, label, markup]): CatalogIcon => ({ id, label, markup, pack: id.startsWith("lucide-") ? "lucide" : "bootstrap" })),
}));

const byId = new Map(ICON_GROUPS.flatMap(({ items }) => items.map((item) => [item.id, item] as const)));

export function findCatalogIcon(id: string) {
  return byId.get(id);
}

export function matchesCatalogIcon(icon: CatalogIcon, query: string, groupLabel: string) {
  const searchable = normalizeSearch([icon.label, icon.id.replaceAll("-", " "), groupLabel].join(" "));
  return normalizeSearch(query).replace(/[-_]/g, " ").split(/\s+/).every((part) => searchable.includes(part));
}

export function catalogIconSvg(icon: CatalogIcon) {
  const outline = icon.pack === "lucide";
  const size = outline ? 24 : 16;
  const style = outline ? 'fill="none" stroke="#334155" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' : 'fill="#334155"';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" ${style}>${icon.markup}</svg>`;
}
