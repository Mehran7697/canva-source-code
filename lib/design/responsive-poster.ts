import type { DesignDoc, PageData, SerializedObject } from "./types";

function number(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function fraction(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function origin(value: unknown): number {
  if (value === "left" || value === "top") return 0;
  if (value === "right" || value === "bottom") return 1;
  return number(value, 0.5); // Fabric 7 defaults to center.
}

/**
 * Rasterize the displayed frame at 1× or 2×, with the same layout.
 * Run before hiding controls so background detection matches the preview.
 */
export type PosterPixelScale = 1 | 2;

export function posterAtViewport(doc: DesignDoc, viewport?: { width: number; height: number }, pixelScale: PosterPixelScale = 1): DesignDoc {
  if (!viewport || !Number.isFinite(viewport.width) || !Number.isFinite(viewport.height)) return doc;
  const width = Math.round(viewport.width);
  const height = Math.round(viewport.height);
  if (width <= 0 || height <= 0) return doc;
  const layout = createPosterLayout(doc.width, doc.height, width * pixelScale, height * pixelScale);
  return { ...doc, width: layout.width, height: layout.height, pages: doc.pages.map(layout.reflow) };
}

/** Reposition elements on a fresh canvas; don't stretch or crop the foreground. */
export function createPosterLayout(sourceWidth: number, sourceHeight: number, viewportWidth: number, viewportHeight: number) {
  const width = Math.max(1, Math.round(viewportWidth));
  const height = Math.max(1, Math.round(viewportHeight));
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const extraX = width - sourceWidth * scale;
  const extraY = height - sourceHeight * scale;

  function foreground(layer: SerializedObject): SerializedObject {
    const left = number(layer.left, 0);
    const top = number(layer.top, 0);
    const dx = fraction(left / sourceWidth) * extraX;
    const dy = fraction(top / sourceHeight) * extraY;
    // Child coordinates are group-local, so their geometry already inherits the
    // root transform. Only explicitly canvas-positioned clip paths need a move.
    function moveClipPaths(node: SerializedObject): SerializedObject {
      const clip = node.clipPath as SerializedObject | undefined;
      let result = node;
      if (clip && typeof clip === "object" && !Array.isArray(clip) && clip.absolutePositioned) {
        result = { ...result, clipPath: { ...clip,
          left: number(clip.left, 0) * scale + dx, top: number(clip.top, 0) * scale + dy,
          scaleX: number(clip.scaleX, 1) * scale, scaleY: number(clip.scaleY, 1) * scale } };
      }
      if (Array.isArray(node.objects)) result = { ...result, objects: (node.objects as SerializedObject[]).map(moveClipPaths) };
      return result;
    }
    return { ...moveClipPaths(layer), left: left * scale + dx, top: top * scale + dy,
      scaleX: number(layer.scaleX, 1) * scale, scaleY: number(layer.scaleY, 1) * scale };
  }

  function cover(layer: SerializedObject): SerializedObject | null {
    if (extraX < 0.001 && extraY < 0.001) return null;
    if (!["image", "rect"].includes(String(layer.type).toLowerCase()) ||
      layer.posterFieldId || layer.clickTarget || layer.clipPath || layer.flipX || layer.flipY ||
      number(layer.angle, 0) || number(layer.skewX, 0) || number(layer.skewY, 0)) return null;
    const sw = number(layer.width, 0) * number(layer.scaleX, 1);
    const sh = number(layer.height, 0) * number(layer.scaleY, 1);
    const ox = origin(layer.originX);
    const oy = origin(layer.originY);
    const x = number(layer.left, 0) - sw * ox;
    const y = number(layer.top, 0) - sh * oy;
    if (sw <= 0 || sh <= 0 || x > 0.5 || y > 0.5 || x + sw < sourceWidth - 0.5 || y + sh < sourceHeight - 0.5) return null;
    // The bottom full-bleed layer behaves as a background; preserving its
    // aspect ratio can crop the background alone. Other layers remain in view.
    const multiplier = Math.max(width / sw, height / sh);
    return { ...layer,
      left: width / 2 + sw * multiplier * (ox - 0.5), top: height / 2 + sh * multiplier * (oy - 0.5),
      scaleX: number(layer.scaleX, 1) * multiplier, scaleY: number(layer.scaleY, 1) * multiplier };
  }

  return {
    width, height,
    reflow(page: PageData): PageData {
      const firstVisible = page.objects.findIndex((layer) => layer.visible !== false && layer.opacity !== 0);
      return { ...page, objects: page.objects.map((layer, index) =>
        (index === firstVisible ? cover(layer) : null) ?? foreground(layer)) };
    },
  };
}
