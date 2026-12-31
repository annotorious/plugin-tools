import { boundsFromPoints, type Polyline, type RuntimeImageAnnotation } from '@annotorious/core-image';
import { moveCorner } from '../path/path-utils';
import { snapTo45Degrees } from '../utils';

type Vertex = [number, number];

/**
 * Annotorious has no dedicated line shape. A line is an open polyline with two
 * points, and a mark that tells it apart from a path that happens to have two.
 */
export interface Line extends Polyline {

  // TODO: remove when the core shape types include this field
  editAs?: 'line';

}

export const toLine = (start: Vertex, end: Vertex): Line => ({
  type: 'POLYLINE',
  editAs: 'line',
  geometry: {
    points: [
      { type: 'CORNER', point: start },
      { type: 'CORNER', point: end }
    ],
    bounds: boundsFromPoints([start, end])
  }
});

/**
 * Match function for the line editor. The mark alone isn't enough: the shape may
 * have been changed elsewhere, and the editor only supports straight, open lines.
 */
export const isLine = ({ target: { selector } }: RuntimeImageAnnotation): boolean => {
  if (selector.type !== 'POLYLINE' || (selector as Line).editAs !== 'line') return false;

  const { closed, points } = selector.geometry;
  return !closed && points.length === 2 && points.every(({ type }) => type === 'CORNER');
}

/** Moves the start (0) or end (1) of a line. Snapping is relative to the other end. **/
export const moveEndPoint = (line: Polyline, idx: 0 | 1, [dx, dy]: Vertex, snap: boolean): Polyline => {
  const { points } = line.geometry;

  const moved = points[idx];
  const fixed = points[1 - idx];
  if (!snap || !moved || !fixed) return moveCorner(line, idx, [dx, dy]);

  const [x, y] = moved.point;
  const [snappedX, snappedY] = snapTo45Degrees(fixed.point, [x + dx, y + dy]);
  return moveCorner(line, idx, [snappedX - x, snappedY - y]);
}
