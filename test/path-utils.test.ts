import { describe, expect, it } from 'vitest';
import type { Polyline, PolylinePoint } from '@annotorious/core-image';
import {
  deletePoints,
  getPathMidpoint,
  insertCorner,
  moveCorner,
  moveHandle,
  movePolyline,
  relinkHandles,
  toggleCorner,
  updatePoints
} from '../src/path/path-utils';

const corner = (x: number, y: number): PolylinePoint => ({ type: 'CORNER', point: [x, y] });

const polyline = (points: PolylinePoint[], closed = false): Polyline => updatePoints({
  type: 'POLYLINE',
  geometry: { points: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 }, ...(closed ? { closed } : {}) }
}, points);

const curve: PolylinePoint = {
  type: 'CURVE', point: [100, 0], inHandle: [80, 0], outHandle: [140, 0], locked: true
};

const path = polyline([corner(0, 0), curve, corner(200, 0)]);

describe('path utils', () => {
  it('moves the polyline, including handles and bounds', () => {
    const moved = movePolyline(path, [10, 5]);
    expect(moved.geometry.points[0]).toEqual(corner(10, 5));
    expect(moved.geometry.points[1]).toEqual({
      ...curve, point: [110, 5], inHandle: [90, 5], outHandle: [150, 5]
    });
    expect(moved.geometry.bounds.minX).toBe(10);
    expect(moved.geometry.bounds.maxX).toBe(210);
    expect(moved.geometry.bounds.minY).toBeCloseTo(5);
    expect(moved.geometry.bounds.maxY).toBeCloseTo(5);
  });

  it('moves a single corner', () => {
    const moved = moveCorner(path, 2, [0, 50]);
    expect(moved.geometry.points.map(p => p.point)).toEqual([[0, 0], [100, 0], [200, 50]]);
    expect(moved.geometry.bounds.maxY).toBe(50);
  });

  it('keeps locked handles aligned, and preserves the length of the opposite handle', () => {
    const { points } = moveHandle(path, 1, 'IN', [20, -30]).geometry;
    expect(points[1]!.inHandle).toEqual([100, -30]);
    expect(points[1]!.outHandle![0]).toBeCloseTo(100);
    expect(points[1]!.outHandle![1]).toBeCloseTo(40);
    expect(points[1]!.locked).toBe(true);
  });

  it('breaks handles apart when unlocked', () => {
    const { points } = moveHandle(path, 1, 'OUT', [0, 30], true).geometry;
    expect(points[1]).toEqual({ ...curve, outHandle: [140, 30], locked: false });
  });

  it('re-links handles symmetrically', () => {
    const unlocked = moveHandle(path, 1, 'OUT', [0, 30], true);
    expect(relinkHandles(unlocked, 1).geometry.points[1])
      .toEqual({ ...curve, outHandle: [120, 0], locked: true });

    // Not a curve
    expect(relinkHandles(path, 0)).toBe(path);
  });

  it('toggles between corner and curve, and updates bounds', () => {
    const zigzag = polyline([corner(0, 0), corner(100, 100), corner(200, 0)]);

    const curved = toggleCorner(zigzag, 0, 1);
    expect(curved.geometry.points[0]!.type).toBe('CURVE');
    expect(curved.geometry.points[0]!.locked).toBe(true);

    const middle = toggleCorner(zigzag, 1, 1).geometry.points[1]!;
    expect(middle.inHandle).toEqual([40, 100]);
    expect(middle.outHandle).toEqual([160, 100]);

    // Closed path: handles stick out of the corner points' bounding box
    const closed = polyline([corner(0, 0), corner(100, 100), corner(200, 0)], true);
    expect(toggleCorner(closed, 0, 1).geometry.bounds.minX).toBeLessThan(0);

    expect(toggleCorner(curved, 0, 1).geometry.points[0]!.type).toBe('CORNER');
  });

  it('inserts and deletes points', () => {
    const inserted = insertCorner(path, 0, [50, 20]);
    expect(inserted.geometry.points.map(p => p.point)).toEqual([[0, 0], [50, 20], [100, 0], [200, 0]]);

    expect(deletePoints(inserted, [1, 2])!.geometry.points).toEqual([corner(0, 0), corner(200, 0)]);

    // Too few points left
    expect(deletePoints(path, [0, 1])).toBeUndefined();
    expect(deletePoints(polyline([corner(0, 0), corner(1, 1), corner(2, 0)], true), [0])).toBeUndefined();
  });

  it('computes midpoints on straight and curved segments', () => {
    expect(getPathMidpoint(corner(0, 0), corner(100, 50))).toEqual([50, 25]);
    expect(getPathMidpoint(
      { type: 'CURVE', point: [0, 0], outHandle: [0, 80] },
      { type: 'CURVE', point: [100, 0], inHandle: [100, 80] }
    )).toEqual([50, 60]);
  });
});
