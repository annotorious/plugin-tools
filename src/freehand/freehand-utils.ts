import { boundsFromPoints, simplifyPoints, type Polyline } from '@annotorious/core-image';

type Vertex = [number, number];

// All distances are in screen pixels

/** Max. difference between the smoothed stroke and the final shape **/
const SIMPLIFY_TOLERANCE = 0.25;

/** How often the stroke is smoothed. More passes make it softer. **/
const SMOOTHING_PASSES = 2;

/** Max. distance that smoothing can move a point, so that corners stay sharp **/
const MAX_SMOOTHING_OFFSET = 1;

export const toPolyline = (vertices: Vertex[]): Polyline => ({
  type: 'POLYLINE',
  geometry: {
    points: vertices.map(point => ({ type: 'CORNER', point })),
    bounds: boundsFromPoints(vertices)
  }
});

/** Moves each point towards the average of its neighbors. Start and end stay in place. **/
const averagePoints = (points: Vertex[]): Vertex[] =>
  points.map((pt, idx) => {
    const prev = points[idx - 1];
    const next = points[idx + 1];
    if (!prev || !next) return pt;

    return [
      (prev[0] + 2 * pt[0] + next[0]) / 4,
      (prev[1] + 2 * pt[1] + next[1]) / 4
    ];
  });

/** Removes jitter from a shaky hand, and from pointer positions being rounded to full pixels **/
export const smoothStroke = (points: Vertex[], maxOffset: number): Vertex[] => {
  let smoothed = points;

  for (let i = 0; i < SMOOTHING_PASSES; i++)
    smoothed = averagePoints(smoothed);

  return points.map(([x, y], idx) => {
    const [sx, sy] = smoothed[idx] ?? [x, y];

    const offset = Math.hypot(sx - x, sy - y);
    const ratio = offset > maxOffset ? maxOffset / offset : 1;

    return [x + (sx - x) * ratio, y + (sy - y) * ratio];
  });
}

/**
 * Converts a freehand stroke to an open polyline. Smooths the stroke, and
 * removes points that don't make a visible difference.
 * @param points the points of the stroke, in image coordinates
 * @param viewportScale the current scale, from image to screen pixels
 */
export const strokeToPolyline = (points: Vertex[], viewportScale: number): Polyline => {
  const smoothed = smoothStroke(points, MAX_SMOOTHING_OFFSET / viewportScale);
  return toPolyline(simplifyPoints(smoothed, SIMPLIFY_TOLERANCE / viewportScale));
}
