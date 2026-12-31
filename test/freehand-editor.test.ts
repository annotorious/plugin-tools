import { describe, expect, it } from 'vitest';
import type { Polyline } from '@annotorious/core-image';
import { isFreehand, toFreehand } from '../src/freehand';
import { resizePolyline, type Corner } from '../src/freehand/resize';

type Vertex = [number, number];

const getPoints = (shape: Polyline) => shape.geometry.points.map(p => p.point);

describe('resizePolyline', () => {
  // Bounds: 100, 100 to 300, 200
  const shape = toFreehand([[100, 100], [200, 200], [300, 150]]);

  const resize = (corner: Corner, delta: Vertex, keepProportions = false, s: Polyline = shape) =>
    resizePolyline(s, corner, delta, { keepProportions, minSize: 5 });

  it.each<[Corner, Vertex, Vertex[]]>([
    ['BOTTOM_RIGHT', [200, 100], [[100, 100], [300, 300], [500, 200]]],
    ['TOP_LEFT', [-200, -100], [[-100, 0], [100, 200], [300, 100]]],
    ['TOP_RIGHT', [200, -100], [[100, 0], [300, 200], [500, 100]]],
    ['BOTTOM_LEFT', [-200, 100], [[-100, 100], [100, 300], [300, 200]]]
  ])('resizes from the %s corner, and keeps the opposite one in place', (corner, delta, expected) => {
    expect(getPoints(resize(corner, delta))).toEqual(expected);
  });

  it('updates the bounds, and keeps the mark', () => {
    const resized = resize('BOTTOM_RIGHT', [200, 0]);
    expect(resized.geometry.bounds).toEqual({ minX: 100, minY: 100, maxX: 500, maxY: 200 });
    expect(resized).toHaveProperty('editAs', 'freehand');
  });

  it('can keep the proportions', () => {
    const { bounds } = resize('BOTTOM_RIGHT', [200, 10], true).geometry;
    expect(bounds).toEqual({ minX: 100, minY: 100, maxX: 500, maxY: 300 });
  });

  it('mirrors the shape when dragged past the opposite corner', () => {
    expect(getPoints(resize('BOTTOM_RIGHT', [-400, 0]))).toEqual([[100, 100], [0, 200], [-100, 150]]);
  });

  it('does not collapse to a line', () => {
    const flat = resize('BOTTOM_RIGHT', [0, -100]);
    expect(flat.geometry.bounds.maxY - flat.geometry.bounds.minY).toBeCloseTo(5);

    // The form is still there
    const restored = resize('BOTTOM_RIGHT', [0, 95], false, flat);
    getPoints(restored).forEach(([x, y], i) => {
      expect(x).toBeCloseTo(getPoints(shape)[i]![0]);
      expect(y).toBeCloseTo(getPoints(shape)[i]![1]);
    });
  });

  it.each([false, true])('supports straight horizontal strokes (keep proportions: %s)', keepProportions => {
    const horizontal = toFreehand([[100, 100], [150, 100], [200, 100]]);
    expect(getPoints(resize('BOTTOM_RIGHT', [100, 50], keepProportions, horizontal)))
      .toEqual([[100, 100], [200, 100], [300, 100]]);
  });

  it('resizes curves, including their handles', () => {
    const curve: Polyline = {
      type: 'POLYLINE',
      geometry: {
        points: [
          { type: 'CURVE', point: [0, 0], outHandle: [10, 0] },
          { type: 'CORNER', point: [100, 100] }
        ],
        bounds: { minX: 0, minY: 0, maxX: 100, maxY: 100 }
      }
    };

    expect(resize('BOTTOM_RIGHT', [100, 0], false, curve).geometry.points[0])
      .toEqual({ type: 'CURVE', point: [0, 0], outHandle: [20, 0] });
  });
});

describe('isFreehand', () => {
  it('matches freehand shapes, but not other polylines', () => {
    const matches = (selector: Polyline) =>
      isFreehand({ id: 'a', bodies: [], target: { annotationId: 'a', selector } });

    const { geometry, ...shape } = toFreehand([[0, 0], [10, 10], [20, 0]]);
    expect(matches({ ...shape, geometry })).toBe(true);
    expect(matches({ type: 'POLYLINE', geometry })).toBe(false);
  });
});
