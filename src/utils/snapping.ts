type Vertex = [number, number];

/**
 * Moves a point to the nearest line that goes through `origin` horizontally,
 * vertically, or diagonally (45 degrees).
 */
export const snapTo45Degrees = (origin: Vertex, point: Vertex): Vertex => {
  const [x0, y0] = origin;

  const dx = point[0] - x0;
  const dy = point[1] - y0;

  // Number of 45 degree steps: 0 and 4 are horizontal, 2 is vertical, 1 and 3 diagonal
  const steps = Math.round(Math.abs(Math.atan2(dy, dx)) / (Math.PI / 4));

  if (steps === 2) return [x0, point[1]];
  if (steps % 2 === 0) return [point[0], y0];

  const offset = (Math.abs(dx) + Math.abs(dy)) / 2;
  return [x0 + offset * Math.sign(dx), y0 + offset * Math.sign(dy)];
}
