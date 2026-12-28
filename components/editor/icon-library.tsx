"use client";

import { useState } from "react";
import { formatNumber, normalizeSearch } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ICONS } from "./elements";
import { catalogIconSvg, ICON_GROUPS, matchesCatalogIcon, type CatalogIcon } from "./icon-catalog";
import { useEditor } from "./editor-context";

const PAGE_SIZE = 36;

export function IconLibrary({ query, onDrag, compact=false }: { compact?:boolean; query: string; onDrag: (event: React.DragEvent, id: string) => void }) {
  const { engine, state, notify } = useEditor();
  const [group, setGroup] = useState("");
  const [shown, setShown] = useState({ query: "", count: PAGE_SIZE });
  const limit = shown.query === query ? shown.count : PAGE_SIZE;
  const builtIn = !group || group === "built-in"
    ? ICONS.filter(({ label, id }) => normalizeSearch(label).includes(query) || id.includes(query)) : [];
  const library = ICON_GROUPS.filter(({ id }) => !group || group === id).flatMap(({ label, items }) =>
    items.filter((icon) => matchesCatalogIcon(icon, query, label)).map((icon) => ({ icon, groupLabel: label })));
  const total = builtIn.length + library.length;
  const tile = `flex aspect-square items-center justify-center rounded-lg border border-transparent bg-ink-50 hover:border-brand-300 hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand-600 ${compact?"max-h-12 p-2":"p-3"}`;

  function add(icon: CatalogIcon) {
    void import("./insert-catalog-icon").then(({ insertCatalogIcon }) => insertCatalogIcon(engine, icon))
      .catch(() => notify("آیکون اضافه نشد", "error"));
  }

  return (
    <div className={compact?"space-y-1.5":"space-y-3"}>
      <label className="block text-xs font-medium text-ink-700">
        دسته‌بندی آیکون‌ها
        <select value={group} onChange={(event) => {
          setGroup(event.target.value);
          setShown({ query, count: PAGE_SIZE });
        }} className="mt-1 h-9 w-full rounded-lg border border-ink-200 bg-white px-2 text-sm text-ink-900">
          <option value="">همهٔ آیکون‌ها</option>
          <option value="built-in">آیکون‌های پایه</option>
          {ICON_GROUPS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <p className="text-xs text-ink-600" aria-live="polite">{formatNumber(total)} آیکون</p>
      {total ? <div className={compact?"grid grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-1":"grid grid-cols-4 gap-2"}>
        {builtIn.map((item) => (
          <button key={item.id} type="button" className={tile} draggable
            onDragStart={(event) => onDrag(event, item.id)} aria-label={`افزودن ${item.label}`} title={item.label}
            onClick={() => void engine.addSerialized([item.build(state.width, state.height)]).catch(() => notify("آیکون اضافه نشد", "error"))}>
            <svg viewBox="0 0 100 100" className="h-full w-full fill-ink-700" aria-hidden="true"><path d={item.preview} fillRule="evenodd" /></svg>
          </button>
        ))}
        {library.slice(0, Math.max(0, limit - builtIn.length)).map(({ icon, groupLabel }) => (
          <button key={icon.id} type="button" className={tile} draggable onDragStart={(event) => onDrag(event, icon.id)}
            onClick={() => add(icon)} aria-label={`افزودن ${icon.label}`} title={`${icon.label} · ${groupLabel}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- bundled inline vectors */}
            <img className="h-full w-full" src={`data:image/svg+xml,${encodeURIComponent(catalogIconSvg(icon))}`} alt="" draggable={false} width={24} height={24} />
          </button>
        ))}
      </div> : <p className="py-4 text-center text-sm text-ink-500">آیکونی پیدا نشد.</p>}
      {total > limit && <Button variant="secondary" size="sm" className="w-full" onClick={() => setShown({ query, count: limit + PAGE_SIZE })}>نمایش بیشتر</Button>}
      <p className="text-center text-[10px] text-ink-500" dir="ltr">
        <a href="https://lucide.dev/" target="_blank" rel="noreferrer" className="underline">Lucide</a>{ " · " }
        <a href="https://icons.getbootstrap.com/" target="_blank" rel="noreferrer" className="underline">Bootstrap Icons</a>
      </p>
    </div>
  );
}
