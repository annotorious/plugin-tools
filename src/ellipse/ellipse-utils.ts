import type { Bounds, Ellipse } from '@annotorious/core-image';

export const ellipseFromBounds = (bounds: Bounds): Ellipse => {
  const { minX, minY, maxX, maxY } = bounds;

  return {
    type: 'ELLIPSE',
    geometry: {
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      rx: (maxX - minX) / 2,
      ry: (maxY - minY) / 2,
      bounds
    }
  };
}

export interface EllipseConstraints {

  /** Constrain to a circle **/
  circle: boolean;

  /** The origin is the center, rather than a corner of the bounding box **/
  centered: boolean;

}

/** Computes the ellipse for a drag from `origin` to `anchor` **/
export const ellipseFromDrag = (
  origin: [number, number],
  anchor: [number, number],
  { circle, centered }: EllipseConstraints
): Ellipse => {
  const [ox, oy] = origin;

  const dx = anchor[0] - ox;
  const dy = anchor[1] - oy;

  const size = Math.max(Math.abs(dx), Math.abs(dy));
  const w = circle ? size : Math.abs(dx);
  const h = circle ? size : Math.abs(dy);

  if (centered)
    return ellipseFromBounds({ minX: ox - w, minY: oy - h, maxX: ox + w, maxY: oy + h });

  const minX = dx < 0 ? ox - w : ox;
  const minY = dy < 0 ? oy - h : oy;

  return ellipseFromBounds({ minX, minY, maxX: minX + w, maxY: minY + h });
}
