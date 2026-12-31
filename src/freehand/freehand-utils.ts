import {
  boundsFromPoints,
  computePolygonArea,
  simplifyPoints,
  type Polygon,
  type Polyline
} from '@annotorious/core-image';

type Vertex = [number, number];

export const toPolyline = (vertices: Vertex[]): Polyline => ({
  type: 'POLYLINE',
  geometry: {
    points: vertices.map(point => ({ type: 'CORNER', point })),
    bounds: boundsFromPoints(vertices)
  }
});

export const toPolygon = (vertices: Vertex[]): Polygon => ({
  type: 'POLYGON',
  geometry: { points: vertices, bounds: boundsFromPoints(vertices) }
});

/**
 * Converts a freehand stroke to a polygon (if closed) or an open polyline,
 * and removes points that don't make a visible difference.
 * @param points the points of the stroke
 * @param closed true if the stroke ended near its start
 * @param tolerance simplification tolerance, in image coordinates
 */
export const strokeToShape = (
  points: Vertex[],
  closed: boolean,
  tolerance: number
): Polygon | Polyline => {
  const [first] = points;

  if (closed && first) {
    // Simplify the full ring, including the segment that closes it
    const ring = simplifyPoints([...points, first], tolerance).slice(0, -1);

    // The stroke may also have returned to the start on (almost) the same way
    if (ring.length > 2 && computePolygonArea(ring) > 4)
      return toPolygon(ring);
  }

  return toPolyline(simplifyPoints(points, tolerance));
}
