import { boundsFromPoints, simplifyPoints, type Polyline } from '@annotorious/core-image';

type Vertex = [number, number];

export const toPolyline = (vertices: Vertex[]): Polyline => ({
  type: 'POLYLINE',
  geometry: {
    points: vertices.map(point => ({ type: 'CORNER', point })),
    bounds: boundsFromPoints(vertices)
  }
});

/**
 * Converts a freehand stroke to an open polyline, and removes points that
 * don't make a visible difference.
 * @param points the points of the stroke
 * @param tolerance simplification tolerance, in image coordinates
 */
export const strokeToPolyline = (points: Vertex[], tolerance: number): Polyline =>
  toPolyline(simplifyPoints(points, tolerance));
