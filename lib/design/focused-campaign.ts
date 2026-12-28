import type { PageData, PosterField, SerializedObject } from "./types";

/** Only show editable content from the active page, not other pages or decoration. */
export function focusedTextLayers(page: PageData, requireId = true) {
  return page.objects.filter(object => (!requireId || typeof object.id === "string") && typeof object.text === "string" &&
    object.visible !== false && !object.locked && !object.posterFieldId && !object.clickTarget &&
    !(Array.isArray(object.posterTextBindings) && object.posterTextBindings.length) &&
    ((object.text as string).trim()==="" || /[\p{L}\p{N}]/u.test(object.text as string)))
    .map(object => ({ id: typeof object.id === "string" ? object.id : "", text: object.text as string, size: Number(object.fontSize) || 0,
      top: Number(object.top) || 0 }));
  // Layer order is stable when an element is dragged; field labels must not swap with its coordinates.
}

export function focusedPageFields(page: PageData, fields: readonly PosterField[]) {
  const ids = new Set<string>();
  function visit(objects: SerializedObject[]) {
    for (const object of objects) {
      if (object.visible === false || object.locked) continue;
      if (typeof object.posterFieldId === "string" && !object.showValue) ids.add(object.posterFieldId);
      if (Array.isArray(object.objects)) visit(object.objects as SerializedObject[]);
    }
  }
  visit(page.objects);
  return fields.filter(field => field.showOnPoster && ids.has(field.id));
}

/** Prefer a custom page name, otherwise the same heading or question shown in the focused editor. */
export function campaignPageTitle(page: PageData, fields: readonly PosterField[]): string {
  const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g," ").trim();
  const role = page.flowRole ?? "content";
  const stage = role === "start" ? "شروع" : role === "end" ? "پایان" : "محتوا";
  const name = clean(page.name);
  if (name && !["شروع","محتوا","پایان","صفحهٔ محتوا"].includes(name) &&
      !/^صفحه[ٔ‌ ]*[\d۰-۹٠-٩]+$/.test(name)) return name;
  const layers = focusedTextLayers(page,false);
  const primary = layers.filter(layer=>layer.size>=34);
  const main = primary.length ? primary : layers;
  const question = role === "content" && main.length>2 && focusedPageFields(page,fields).some(field=>field.kind!=="button");
  const heading = (question ? main.slice(2) : main).map(layer=>clean(layer.text)).find(Boolean);
  return heading || stage;
}

/** One indicator per actual page, including every individual content page. */
export function campaignPageProgress(pages: readonly PageData[], activeIndex: number) {
  let contentCount = 0;
  return pages.map((page, index) => {
    const role = page.flowRole ?? "content";
    return {
      id: page.id,
      name: page.name,
      number: index + 1,
      role,
      contentOrdinal: role === "content" ? ++contentCount : undefined,
      status: index === activeIndex ? "current" as const : index < activeIndex ? "past" as const : "upcoming" as const,
    };
  });
}
