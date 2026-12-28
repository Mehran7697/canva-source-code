/**
 * Resolution of the interactive canvas backstore, independent of layout/zoom.
 * Add supersampling only when affordable; never lower the display's native
 * density or change document/export dimensions. Budget applies to each of
 * Fabric's two display canvases, not the existing export pipeline.
 */
export const EXTRA_RENDER_PIXEL_BUDGET = 4_000_000;
const EXTRA_RENDER_SIDE_LIMIT = 4096;
const MAX_EXTRA_DENSITY = 3;

export function editorRenderDensity(width: number, height: number, nativeDensity = 1): number {
  const native = Number.isFinite(nativeDensity) ? Math.max(1, nativeDensity) : 1;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return native;
  const maxAffordable = Math.min(MAX_EXTRA_DENSITY, Math.sqrt(EXTRA_RENDER_PIXEL_BUDGET / (width * height)),
    EXTRA_RENDER_SIDE_LIMIT / width, EXTRA_RENDER_SIDE_LIMIT / height);
  // Quarter-step increments reduce reallocations while zooming.
  const supersample = Math.floor(maxAffordable * 4) / 4;
  return Math.max(native, supersample);
}
