import { describe, expect, it } from 'vitest';
import type { Polyline } from '@annotorious/core-image';
import { FreehandTool } from '../src/freehand';
import { strokeToFreehand } from '../src/freehand/freehand-utils';
import { setupTool } from './fixtures';

type Vertex = [number, number];

/** A circular stroke that ends exactly where it started **/
const circle = (radius: number, steps = 72): Vertex[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = 2 * Math.PI * (i % steps) / steps;
    return [200 + radius * Math.cos(angle), 200 + radius * Math.sin(angle)];
  });

const draw = (stroke: Vertex[]) => {
  const tool = setupTool(FreehandTool, 'drag');
  tool.send('pointerdown', ...stroke[0]!);
  stroke.slice(1).forEach(pt => tool.send('pointermove', ...pt));
  const { stopped } = tool.send('pointerup', ...stroke.at(-1)!);
  return { ...tool, stopped };
}

describe('freehand tool', () => {
  it('creates a simplified open polyline', () => {
    const { onStart, onComplete, stopped, dispose } = draw([[10, 10], [30, 10], [50, 10], [70, 10], [90, 10]]);

    expect(onStart).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({
      type: 'POLYLINE',
      editAs: 'freehand',
      geometry: {
        points: [[10, 10], [90, 10]].map(point => ({ type: 'CORNER', point })),
        bounds: { minX: 10, minY: 10, maxX: 90, maxY: 10 }
      }
    });
    expect(stopped).toHaveBeenCalled();
    dispose();
  });

  it.each([100, 12])('stays open if the stroke returns to the start (radius %i)', radius => {
    const { onUpdate, onComplete, stopped, dispose } = draw(circle(radius));

    const { type, geometry } = onComplete.mock.lastCall![0] as Polyline;
    expect(type).toBe('POLYLINE');
    expect(geometry.closed).toBeFalsy();
    expect(geometry.points.length).toBeGreaterThan(5);
    expect(geometry.points.length).toBeLessThan(73);
    expect(geometry.points.at(-1)).toEqual(geometry.points[0]);
    expect(geometry.bounds.maxX - geometry.bounds.minX).toBeCloseTo(2 * radius, -1);

    // The type must not change while drawing, either
    expect(onUpdate.mock.calls.every(([shape]) => shape.type === 'POLYLINE')).toBe(true);

    // Start and end point are the same, but this is not a click
    expect(stopped).toHaveBeenCalled();
    dispose();
  });

  it('keeps the turning point if the stroke returns on the same way', () => {
    const { onComplete, dispose } = draw([[10, 10], [50, 10], [90, 10], [50, 10], [12, 10]]);

    const { type, geometry } = onComplete.mock.lastCall![0] as Polyline;
    expect(type).toBe('POLYLINE');
    expect(geometry.points.map(p => p.point)).toEqual([[10, 10], [89, 10], [12, 10]]);
    dispose();
  });

  it('lets clicks through', () => {
    const { onCancel, onComplete, stopped, dispose } = draw([[10, 10], [12, 12]]);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    expect(stopped).not.toHaveBeenCalled();
    dispose();
  });

  it('ignores a second pointer, and cancels on pointercancel', () => {
    const { send, onStart, onUpdate, onCancel, dispose } = setupTool(FreehandTool, 'drag');
    const second = { pointerId: 2, isPrimary: false };

    send('pointerdown', 10, 10);
    send('pointerdown', 200, 200, second);
    send('pointermove', 250, 250, second);
    send('pointercancel', 250, 250, second);
    expect(onStart).toHaveBeenCalledOnce();
    expect(onUpdate).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();

    send('pointercancel', 10, 10);
    expect(onCancel).toHaveBeenCalledOnce();
    dispose();
  });

  it('uses coalesced events for fast strokes', () => {
    const { send, onUpdate, dispose } = setupTool(FreehandTool, 'drag');

    send('pointerdown', 10, 10);
    send('pointermove', 90, 90, {
      getCoalescedEvents: () => [[50, 10], [90, 10], [90, 90]].map(([offsetX, offsetY]) => ({ offsetX, offsetY }))
    });

    const { geometry } = onUpdate.mock.lastCall![0] as Polyline;
    expect(geometry.points.map(p => p.point)).toEqual([[10, 10], [50, 10], [90, 10], [90, 90]]);
    dispose();
  });
});

describe('strokeToFreehand', () => {
  const getPoints = (stroke: Vertex[], scale = 1) =>
    strokeToFreehand(stroke, scale).geometry.points.map(p => p.point);

  const radius = ([x, y]: Vertex) => Math.hypot(x - 200, y - 200);

  /** Sum of all turns between segments, in degrees. Jagged lines have a high value. **/
  const totalTurn = (points: Vertex[]) => points.slice(2).reduce((total, c, i) => {
    const [a, b] = [points[i]!, points[i + 1]!];
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    return total + Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180 / Math.PI;
  }, 0);

  it('smooths strokes that are rounded to full pixels', () => {
    const rounded = circle(100, 300).map(([x, y]): Vertex => [Math.round(x), Math.round(y)]);
    const points = getPoints(rounded);

    // A perfect circle has 360 degrees
    expect(totalTurn(rounded)).toBeGreaterThan(1500);
    expect(totalTurn(points)).toBeLessThan(500);
    points.forEach(pt => expect(Math.abs(radius(pt) - 100)).toBeLessThan(1));
  });

  it('keeps the start and the end', () => {
    const points = getPoints([[10, 10], [13, 14], [16, 9], [20, 15]]);
    expect(points[0]).toEqual([10, 10]);
    expect(points.at(-1)).toEqual([20, 15]);
  });

  it.each([1, 0.25, 4])('keeps corners sharp, even in fast strokes (scale %f)', scale => {
    const corner: Vertex = [200, 100];
    const points = getPoints([[100, 100], [150, 100], corner, [200, 150], [200, 200]], scale);

    const distances = points.map(([x, y]) => Math.hypot(x - corner[0], y - corner[1]) * scale);
    expect(Math.min(...distances)).toBeLessThanOrEqual(1.001);
  });

  it('keeps more detail when zoomed in', () => {
    expect(getPoints(circle(100), 4).length).toBeGreaterThan(getPoints(circle(100), 0.25).length);
  });
});
