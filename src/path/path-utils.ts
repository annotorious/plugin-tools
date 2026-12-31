import {
  approximateAsPolygon,
  boundsFromPoints,
  type Polyline,
  type PolylinePoint
} from '@annotorious/core-image';

type Vertex = [number, number];

/** Replaces the points of a polyline, and updates its bounds **/
export const updatePoints = (polyline: Polyline, points: PolylinePoint[]): Polyline => ({
  ...polyline,
  geometry: {
    ...polyline.geometry,
    points,
    bounds: boundsFromPoints(approximateAsPolygon(points, polyline.geometry.closed))
  }
});

const updatePointAt = (
  polyline: Polyline,
  idx: number,
  update: (point: PolylinePoint) => PolylinePoint
): Polyline =>
  updatePoints(polyline, polyline.geometry.points.map((pt, i) => i === idx ? update(pt) : pt));

const translate = ([x, y]: Vertex, [dx, dy]: Vertex): Vertex => [x + dx, y + dy];

/** Applies a transformation to a point and its handles **/
const mapPoint = (pt: PolylinePoint, fn: (vertex: Vertex) => Vertex): PolylinePoint => ({
  ...pt,
  point: fn(pt.point),
  ...(pt.inHandle ? { inHandle: fn(pt.inHandle) } : {}),
  ...(pt.outHandle ? { outHandle: fn(pt.outHandle) } : {})
});

/** Applies a transformation to all points of a polyline, and their handles **/
export const mapPoints = (polyline: Polyline, fn: (vertex: Vertex) => Vertex): Polyline =>
  updatePoints(polyline, polyline.geometry.points.map(pt => mapPoint(pt, fn)));

/** Moves the entire polyline **/
export const movePolyline = (polyline: Polyline, delta: Vertex): Polyline =>
  mapPoints(polyline, vertex => translate(vertex, delta));

/** Moves one corner, along with its handles **/
export const moveCorner = (polyline: Polyline, idx: number, delta: Vertex): Polyline =>
  updatePointAt(polyline, idx, pt => mapPoint(pt, vertex => translate(vertex, delta)));

/**
 * Computes the position of the opposite handle so that both handles are on a
 * straight line. Keeps the opposite handle's distance from the point.
 */
const alignOppositeHandle = (point: Vertex, handle: Vertex, opposite: Vertex): Vertex => {
  const dx = handle[0] - point[0];
  const dy = handle[1] - point[1];

  const length = Math.hypot(dx, dy);
  if (length === 0) return opposite;

  const oppositeLength = Math.hypot(opposite[0] - point[0], opposite[1] - point[1]);

  return [
    point[0] - (dx / length) * oppositeLength,
    point[1] - (dy / length) * oppositeLength
  ];
}

/**
 * Moves one bezier handle. If the handles are locked, the opposite handle
 * follows. Use `unlock` to break them apart.
 */
export const moveHandle = (
  polyline: Polyline,
  idx: number,
  handle: 'IN' | 'OUT',
  delta: Vertex,
  unlock = false
): Polyline => updatePointAt(polyline, idx, pt => {
  if (pt.type !== 'CURVE') return pt;

  const [key, oppositeKey] = handle === 'IN'
    ? ['inHandle', 'outHandle'] as const
    : ['outHandle', 'inHandle'] as const;

  const current = pt[key];
  if (!current) return pt;

  const moved = translate(current, delta);
  const locked = !unlock && Boolean(pt.locked);
  const opposite = pt[oppositeKey];

  return {
    ...pt,
    locked,
    [key]: moved,
    ...(opposite && locked ? { [oppositeKey]: alignOppositeHandle(pt.point, moved, opposite) } : {})
  };
});

/** Re-establishes locked, symmetrical handles **/
export const relinkHandles = (polyline: Polyline, idx: number): Polyline => {
  const pt = polyline.geometry.points[idx];
  if (!pt || pt.type !== 'CURVE') return polyline;

  const handle = pt.inHandle ?? pt.outHandle;
  if (!handle) return polyline;

  const dx = handle[0] - pt.point[0];
  const dy = handle[1] - pt.point[1];
  if (dx === 0 && dy === 0) return polyline;

  const opposite: Vertex = [pt.point[0] - dx, pt.point[1] - dy];

  return updatePointAt(polyline, idx, pt => ({
    ...pt,
    locked: true,
    inHandle: pt.inHandle ? handle : opposite,
    outHandle: pt.inHandle ? opposite : handle
  }));
}

/** Inserts a new corner after the point with the given index **/
export const insertCorner = (polyline: Polyline, afterIdx: number, point: Vertex): Polyline => {
  const { points } = polyline.geometry;

  return updatePoints(polyline, [
    ...points.slice(0, afterIdx + 1),
    { type: 'CORNER', point },
    ...points.slice(afterIdx + 1)
  ]);
}

/**
 * Deletes the points with the given indices. Returns undefined if there would
 * be too few points left: open paths need two, closed paths three.
 */
export const deletePoints = (polyline: Polyline, indices: number[]): Polyline | undefined => {
  const { points, closed } = polyline.geometry;

  const remaining = points.filter((_, i) => !indices.includes(i));
  if (remaining.length < (closed ? 3 : 2)) return;

  return updatePoints(polyline, remaining);
}

const calculateTangentDirection = (
  polyline: Polyline,
  idx: number,
  viewportScale: number
): Vertex => {
  const { points, closed } = polyline.geometry;

  const current = points[idx];
  if (!current) return [0, 0];

  // The path ends at the first and last point, unless it is closed. In this
  // case, use the direction from or to the point itself.
  const previous = points[idx - 1] ?? (closed ? points.at(-1) : undefined) ?? current;
  const next = points[idx + 1] ?? (closed ? points[0] : undefined) ?? current;

  const dx = next.point[0] - previous.point[0];
  const dy = next.point[1] - previous.point[1];

  const length = Math.hypot(dx, dy);
  if (length === 0) return [0, 0];

  // Handle distance
  const factor = Math.min(0.3 * length, 100 / viewportScale);
  return [dx / length * factor, dy / length * factor];
}

/** Switches a point between corner and smooth curve **/
export const toggleCorner = (polyline: Polyline, idx: number, viewportScale: number): Polyline =>
  updatePointAt(polyline, idx, pt => {
    if (pt.type === 'CURVE')
      return { ...pt, type: 'CORNER' };

    // Convert to curve, with symmetric control points. If the point
    // was a curve before, it still has its previous handles.
    const [tx, ty] = calculateTangentDirection(polyline, idx, viewportScale);

    return {
      ...pt,
      type: 'CURVE',
      inHandle: pt.inHandle ?? [pt.point[0] - tx, pt.point[1] - ty],
      outHandle: pt.outHandle ?? [pt.point[0] + tx, pt.point[1] + ty],
      locked: true
    };
  });

export const getPathMidpoint = (start: PolylinePoint, end: PolylinePoint): Vertex => {
  const cp1 = start.type === 'CURVE' ? start.outHandle ?? start.point : start.point;
  const cp2 = end.type === 'CURVE' ? end.inHandle ?? end.point : end.point;

  // Cubic bezier at t = 0.5. For straight segments, this is the center.
  // Cf. https://www.johndcook.com/blog/2009/12/21/bezier-basics/
  return [
    (start.point[0] + 3 * cp1[0] + 3 * cp2[0] + end.point[0]) / 8,
    (start.point[1] + 3 * cp1[1] + 3 * cp2[1] + end.point[1]) / 8
  ];
}
