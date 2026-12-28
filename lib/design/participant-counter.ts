import type { DesignDoc, SerializedObject } from "./types";
import { isPosterTextLayer, posterPageDownload, readPosterText } from "./poster-fields";

export const PARTICIPANT_COUNTER_TOKEN = "{{شمارنده}}";

function visibleLayers(layers: SerializedObject[]): SerializedObject[] {
  return layers.flatMap(layer => layer.visible === false ? [] : [layer, ...(Array.isArray(layer.objects) ? visibleLayers(layer.objects as SerializedObject[]) : [])]);
}

function isCounterLayer(layer: SerializedObject): boolean {
  return layer.posterParticipantCounter === true && isPosterTextLayer(String(layer.type)) &&
    typeof layer.text === "string" && layer.text.includes(PARTICIPANT_COUNTER_TOKEN);
}

export function hasParticipantCounter(doc: DesignDoc): boolean {
  return doc.pages.some(page => visibleLayers(page.objects).some(isCounterLayer));
}

/** Only explicit system-counter layers are changed; ordinary text and CSV remain unchanged. */
export function applyParticipantCount(doc: DesignDoc, count: number | null): DesignDoc {
  if (!hasParticipantCounter(doc)) return doc;
  const text = count !== null && Number.isSafeInteger(count) && count >= 0 ? count.toLocaleString("fa-IR") : "—";
  function visit(layer: SerializedObject): SerializedObject {
    if (isCounterLayer(layer)) return { ...layer, text: (layer.text as string).replaceAll(PARTICIPANT_COUNTER_TOKEN, text), styles: {} };
    if (Array.isArray(layer.objects)) {
      const objects = (layer.objects as SerializedObject[]).map(visit);
      if (objects.some((child, i) => child !== (layer.objects as SerializedObject[])[i])) return { ...layer, objects };
    }
    return layer;
  }
  return { ...doc, pages: doc.pages.map(page => {
    const objects = page.objects.map(visit);
    return objects.some((object, i) => object !== page.objects[i]) ? { ...page, objects } : page;
  }) };
}

export function isParticipantResultPage(doc: DesignDoc, pageId: string): boolean {
  const page = doc.pages.find(page => page.id === pageId);
  if (!page) return false;
  if (doc.storyPoster?.pageId === pageId || doc.bookFestival?.pageId === pageId) return true;
  const outputButtons = new Set((doc.posterFields ?? []).filter(field => field.kind === "button" &&
    (field.button?.target === "download" || field.button?.target === "share")).map(field => field.id));
  return visibleLayers(page.objects).some(layer => outputButtons.has(String(layer.posterFieldId ?? "")) ||
    layer.clickTarget === "download" || layer.clickTarget === "share");
}

/** Verify the current output's required fields without sending responses or photo data. */
export function canCountRenderedResult(doc: DesignDoc, index: number, entries: Record<string, string>, photos: Record<string, unknown>): boolean {
  if (index <= 0 || !doc.pages[index] || !isParticipantResultPage(doc, doc.pages[index].id)) return false;
  try {
    const required = new Map((posterPageDownload(doc, index).posterFields ?? []).map(field => [field.id, field]));
    const computedIds = visibleLayers(doc.pages[index].objects).flatMap(layer => {
      const rule = layer.posterComputed as {kind?: string; ids?: unknown} | undefined;
      return rule?.kind === "choice-result" && Array.isArray(rule.ids) ? rule.ids.filter((id): id is string => typeof id === "string") : [];
    });
    for (const id of [...(doc.storyPoster?.questionIds ?? doc.bookFestival?.questionIds ?? []), ...computedIds]) {
      const field = doc.posterFields?.find(field => field.id === id);
      if (field) required.set(id, field);
    }
    for (const field of required.values()) {
      if (field.kind === "photo") { if (field.required && !photos[field.id]) return false; }
      else if (field.kind !== "button") readPosterText(field, entries[field.id] ?? "");
    }
    return true;
  } catch { return false; }
}

export function participantBrowserId(storage: Pick<Storage, "getItem" | "setItem">, key: string, newId: () => string): string | null {
  const storageKey = "postermaker-participant:" + key;
  try {
    const existing = storage.getItem(storageKey);
    if (existing && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(existing)) return existing;
    const id = newId();
    storage.setItem(storageKey, id);
    return id;
  } catch { return null; } // no durable identifier: do not inflate counts on every reload
}
