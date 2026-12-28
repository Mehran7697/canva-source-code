import { Group, type FabricObject } from "fabric";
import type { PosterField } from "@/lib/design/types";
import { canBindPosterField, posterFrameSize } from "@/lib/design/poster-fields";
import { choiceCardLayout } from "@/lib/design/choice-cards";
import { PERSIAN_FONT } from "@/lib/i18n";

/** Draw only in the live editor; never add or serialize fake option layers. */
export function drawChoicePreviews(ctx: CanvasRenderingContext2D, objects: readonly FabricObject[], fields: readonly PosterField[], adaptive: boolean) {
  const byId = new Map(fields.filter(field => field.showOnPoster && field.kind === "choice" && field.choiceView).map(field => [field.id, field]));
  if (!byId.size) return;
  function visit(object: FabricObject) {
    if (!object.visible || object.clickTarget || object.showValue) return;
    const field = byId.get(object.posterFieldId ?? "");
    if (field && canBindPosterField(field.kind, object.type)) {
      const { width, height } = posterFrameSize(object.width, object.height);
      const g = choiceCardLayout(width, height, field.options, adaptive);
      const dark = object.posterChoiceTheme === "dark";
      ctx.save();
      ctx.transform(...object.calcTransformMatrix());
      ctx.globalAlpha *= object.getObjectOpacity();
      ctx.translate(-width / 2, -height / 2);
      ctx.beginPath(); ctx.rect(0, 0, width, height); ctx.clip();
      ctx.font = '700 ' + g.fontSize + 'px "' + PERSIAN_FONT + '", sans-serif';
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      field.options.forEach((option, i) => {
        const col = i % g.columns;
        const row = Math.floor(i / g.columns);
        const x = width - g.padding - g.cellWidth - col * (g.cellWidth + g.gap);
        const y = g.padding + row * (g.cellHeight + g.gap);
        ctx.beginPath(); ctx.roundRect(x, y, g.cellWidth, g.cellHeight, g.radius);
        ctx.fillStyle = dark ? "#21443C" : "#FFFFFF"; ctx.fill();
        ctx.lineWidth = g.borderWidth; ctx.strokeStyle = dark ? "#35594F" : "#DDD6FE"; ctx.stroke();
        const cx = x + g.innerPadding + g.indicatorSize / 2, cy = y + g.cellHeight / 2;
        ctx.beginPath();
        if (field.choiceView === "checkboxes") ctx.roundRect(cx - g.indicatorSize / 2, cy - g.indicatorSize / 2, g.indicatorSize, g.indicatorSize, g.indicatorSize * 0.15);
        else ctx.arc(cx, cy, g.indicatorSize / 2, 0, Math.PI * 2);
        ctx.strokeStyle = dark ? "#A7BBA9" : "#8B5CF6"; ctx.stroke();
        // Measure with the real Persian font, breaking on spaces where possible.
        const words = option.split(/\s+/), lines: string[] = [];
        let line = "";
        for (const word of words) {
          const candidate = line ? line + " " + word : word;
          if (line && ctx.measureText(candidate).width > g.textWidth) { lines.push(line); line = word; }
          else line = candidate;
        }
        if (line) lines.push(line);
        const lineHeight = g.fontSize * 1.10;
        ctx.fillStyle = dark ? "#FFF7DA" : "#111827";
        ctx.save(); ctx.beginPath(); ctx.rect(x + g.innerPadding + g.indicatorSize, y, g.cellWidth - 2 * g.innerPadding - g.indicatorSize, g.cellHeight); ctx.clip();
        lines.forEach((line, n) => ctx.fillText(line, x + g.cellWidth - g.innerPadding, cy + (n - (lines.length - 1) / 2) * lineHeight, g.textWidth));
        ctx.restore();
      });
      ctx.restore();
      return;
    }
    if (object instanceof Group) object.getObjects().forEach(visit);
  }
  objects.forEach(visit);
}
