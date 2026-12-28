import { FabricObject, FabricText, Group, util } from "fabric";
import { canBindPosterField } from "@/lib/design/poster-fields";
import type { DesignDoc } from "@/lib/design/types";
import type { HealthIssue } from "./health-check";

// Project later artwork into the input's own axes, independent of page zoom.
// Require 15% frame intersection AND actual paint. Letters have sparse ink:
// 2% of the frame for text, 12% for artwork, at least 25% opaque per pixel.
const size = 96;
function covers(ctx: CanvasRenderingContext2D, frame: FabricObject, art: FabricObject, doc: DesignDoc) {
  const inverse = util.invertTransform(frame.calcTransformMatrix());
  const corners = art.getCoords().map(p => p.transform(inverse));
  const span = (values: number[], length: number) =>
    Math.max(0, Math.min(length / 2, Math.max(...values)) - Math.max(-length / 2, Math.min(...values))) / length;
  if (span(corners.map(p => p.x), frame.width) * span(corners.map(p => p.y), frame.height) < 0.15) return false;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  try {
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / frame.width, size / frame.height);
    ctx.transform(...inverse);
    ctx.beginPath();
    ctx.rect(0, 0, doc.width, doc.height);
    ctx.clip();
    art.render(ctx);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    let painted = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] >= 64) painted++;
    return painted >= size * size * (art instanceof FabricText ? 0.02 : 0.12);
  } finally {
    ctx.restore();
  }
}

export function fieldOverlaps(doc: DesignDoc, page: number, objects: FabricObject[]): HealthIssue[] {
  const fields = new Map(doc.posterFields?.filter(f => f.showOnPoster && f.kind !== "button").map(f => [f.id, f]));
  if (!fields.size) return [];
  const layers: FabricObject[] = [];
  const targets: { frame: FabricObject; start: number; label: string }[] = [];
  // Children paint in order. A bound group cannot cover itself with its own children.
  // Skip clipped subtrees and blend modes that cannot be assessed in isolation.
  function visit(obj: FabricObject, allowInput: boolean) {
    if (!obj.visible || obj.getObjectOpacity() < 0.25 || obj.clipPath ||
        obj.globalCompositeOperation !== "source-over" || obj.excludeFromExport) return;
    const input = allowInput && !obj.clickTarget && !obj.showValue;
    if (obj instanceof Group) {
      for (const child of obj.getObjects()) visit(child, input);
    } else {
      layers.push(obj);
    }
    const field = input && obj.posterFieldId && fields.get(obj.posterFieldId);
    if (field && obj.width > 0 && obj.height > 0 && canBindPosterField(field.kind, obj.type)) {
      targets.push({ frame: obj, start: layers.length, label: field.label });
    }
  }
  for (const obj of objects) visit(obj, true);
  if (!targets.length) return [];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const issues: HealthIssue[] = [];
  if (!ctx) return issues;
  for (const { frame, start, label } of targets) {
    for (let i = start; i < layers.length; i++) {
      const art = layers[i];
      try {
        if (!covers(ctx, frame, art, doc)) continue;
      } catch {
        // Unreadable images must not prevent the other checks or the download.
        canvas.width = size;
        continue;
      }
      const layer = art.name ? `لایهٔ «${art.name}»` : "یک لایه";
      issues.push({ page, objectId: frame.id, label, kind: "field-overlap",
        message: `در خروجی دانلودی، ${layer} روی بخشی از فیلد می‌افتد. آن را جابه‌جا کنید یا پشت فیلد ببرید.` });
      break;
    }
  }
  return issues;
}
