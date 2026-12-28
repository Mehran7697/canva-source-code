export type SnapAnchor = { edgeIndex: number; guide: number };
type SnapResult = { delta: number; anchor?: SnapAnchor };
const ACQUIRE_PX = 6;
const RELEASE_PX = 9;

/** Fabric's drag event precedes the coordinate refresh. */
export function freshDragBounds<T>(target: { setCoords(): void; getBoundingRect(): T }): T {
  target.setCoords();
  return target.getBoundingRect();
}

/**
 * Distances are measured in screen pixels, independent of the document zoom.
 * Hold the same anchor a little longer than the acquisition threshold so a
 * tiny pointer movement cannot oscillate between two nearby guides.
 */
export function snapAxis(edges: readonly number[], guides: readonly number[], zoom: number, anchor?: SnapAnchor, locked = false): SnapResult {
  if (locked || !Number.isFinite(zoom) || zoom <= 0) return { delta: 0 };
  if (anchor && edges[anchor.edgeIndex] !== undefined && guides.includes(anchor.guide)) {
    const delta = anchor.guide - edges[anchor.edgeIndex];
    if (Math.abs(delta) * zoom <= RELEASE_PX) return { delta, anchor };
  }
  let best: SnapResult = { delta: Infinity };
  for (let edgeIndex=0; edgeIndex<edges.length; edgeIndex++) {
    for (const guide of guides) {
      const delta = guide - edges[edgeIndex];
      if (Math.abs(delta) < Math.abs(best.delta)) best = { delta, anchor: { edgeIndex, guide } };
    }
  }
  return Math.abs(best.delta) * zoom <= ACQUIRE_PX ? best : { delta: 0 };
}
