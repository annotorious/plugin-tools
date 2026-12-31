import type { Polyline } from '@annotorious/core-image';
import { mapPoints } from '../path/path-utils';

type Vertex = [number, number];

export const CORNERS = ['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_RIGHT', 'BOTTOM_LEFT'] as const;

export type Corner = typeof CORNERS[number];

export interface ResizeOptions {

  keepProportions: boolean;

  /** Min. width and height, so that a shape can't collapse to a line and lose its form **/
  minSize: number;

}

/**
 * Resizes a polyline by dragging one corner of its bounding box. The opposite
 * corner stays in place. Dragging past it mirrors the shape.
 */
export const resizePolyline = (
  polyline: Polyline,
  corner: Corner,
  [dx, dy]: Vertex,
  { keepProportions, minSize }: ResizeOptions
): Polyline => {
  const { minX, minY, maxX, maxY } = polyline.geometry.bounds;

  const [vertical, horizontal] = corner.split('_');
  const isLeft = horizontal === 'LEFT';
  const isTop = vertical === 'TOP';

  const getScale = (size: number, delta: number) => {
    // A straight horizontal or vertical stroke can only be resized in one direction
    if (size === 0) return undefined;

    const resized = size + delta;
    const limit = Math.min(minSize, size);
    return (Math.abs(resized) < limit ? limit * (resized < 0 ? -1 : 1) : resized) / size;
  }

  let scaleX = getScale(maxX - minX, isLeft ? -dx : dx);
  let scaleY = getScale(maxY - minY, isTop ? -dy : dy);

  if (keepProportions && scaleX !== undefined && scaleY !== undefined) {
    const scale = Math.max(Math.abs(scaleX), Math.abs(scaleY));
    scaleX = scale * Math.sign(scaleX);
    scaleY = scale * Math.sign(scaleY);
  }

  const originX = isLeft ? maxX : minX;
  const originY = isTop ? maxY : minY;

  return mapPoints(polyline, ([x, y]) => [
    originX + (x - originX) * (scaleX ?? 1),
    originY + (y - originY) * (scaleY ?? 1)
  ]);
}
