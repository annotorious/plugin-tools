import { boundsFromPoints, type Polyline, type RuntimeImageAnnotation } from '@annotorious/core-image';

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
