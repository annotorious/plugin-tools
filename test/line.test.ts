import { describe, expect, it } from 'vitest';
import { parseSVGSelector, serializeSVGSelector, type Polyline, type PolylinePoint } from '@annotorious/core-image';
import { isLine, LineTool, moveEndPoint, toLine } from '../src/line';
import { moveCorner, movePolyline } from '../src/path/path-utils';
import { setupTool } from './fixtures';

const LINE = {
  type: 'POLYLINE',
  editAs: 'line',
  geometry: {
    points: [{ type: 'CORNER', point: [10, 40] }, { type: 'CORNER', point: [90, 20] }],
    bounds: { minX: 10, minY: 20, maxX: 90, maxY: 40 }
  }
};

describe('line tool', () => {
  it('creates an open, two-point polyline in drag mode', () => {
    const { drag, onStart, onComplete, dispose } = setupTool(LineTool, 'drag');
    drag([10, 40], [90, 20]);
    expect(onStart).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(LINE);
    dispose();
  });

  it('creates an open, two-point polyline in click mode', () => {
    const { click, onComplete, dispose } = setupTool(LineTool, 'click');
    click(10, 40);
    click(90, 20);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(LINE);
    dispose();
  });

  it.each(['drag', 'click'] as const)('snaps to 45 degrees while SHIFT is pressed in %s mode', mode => {
    const { send, onUpdate, onComplete, dispose } = setupTool(LineTool, mode);
    const lastEnd = () => (onUpdate.mock.lastCall![0] as Polyline).geometry.points[1]!.point;

    send('pointerdown', 10, 10);
    if (mode === 'click') send('pointerup', 10, 10);

    send('pointermove', 90, 20);
    expect(lastEnd()).toEqual([90, 20]);

    // Takes effect right away, without moving the pointer
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
    expect(lastEnd()).toEqual([90, 10]);

    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', shiftKey: false }));
    expect(lastEnd()).toEqual([90, 20]);

    send('pointermove', 90, 80, { shiftKey: true });
    expect(lastEnd()).toEqual([85, 85]);

    if (mode === 'click') send('pointerdown', 90, 80, { shiftKey: true });
    send('pointerup', 90, 80, { shiftKey: true });
    expect(onComplete).toHaveBeenCalledExactlyOnceWith(toLine([10, 10], [85, 85]));
    dispose();
  });

  it('cancels lines that are too short', () => {
    const { click, onCancel, onComplete, dispose } = setupTool(LineTool, 'click');
    click(10, 40);
    click(12, 40);
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    dispose();
  });

  it('keeps its geometry in an SVG selector roundtrip', () => {
    const { drag, onComplete, dispose } = setupTool(LineTool, 'drag');
    drag([10, 40], [90, 20]);

    const line = onComplete.mock.lastCall![0];
    const parsed = parseSVGSelector(serializeSVGSelector(line));
    expect(parsed).toMatchObject({ type: LINE.type, geometry: LINE.geometry });
    dispose();
  });
});

describe('moveEndPoint', () => {
  const line = toLine([10, 10], [90, 10]);

  it('moves one end freely, and keeps the mark', () => {
    expect(moveEndPoint(line, 1, [5, 20], false)).toEqual(toLine([10, 10], [95, 30]));
    expect(moveEndPoint(line, 0, [5, 20], false)).toEqual(toLine([15, 30], [90, 10]));
  });

  it('snaps relative to the other end', () => {
    expect(moveEndPoint(line, 1, [10, 5], true)).toEqual(toLine([10, 10], [100, 10]));
    expect(moveEndPoint(line, 0, [0, 70], true)).toEqual(toLine([15, 85], [90, 10]));
  });
});

describe('isLine', () => {
  const line = toLine([10, 40], [90, 20]);

  const matches = (selector: Polyline) =>
    isLine({ id: 'a', bodies: [], target: { annotationId: 'a', selector } });

  const withPoints = (points: PolylinePoint[], closed = false): Polyline =>
    ({ ...line, geometry: { ...line.geometry, points, closed } });

  it('matches lines, but not paths with two points', () => {
    expect(matches(line)).toBe(true);
    expect(matches({ type: 'POLYLINE', geometry: line.geometry })).toBe(false);
  });

  it('still matches after moving the line or its end points', () => {
    expect(matches(movePolyline(line, [5, 5]))).toBe(true);
    expect(matches(moveCorner(line, 1, [5, 5]))).toBe(true);
  });

  it('does not match shapes that are no longer a line', () => {
    const [start, end] = line.geometry.points as [PolylinePoint, PolylinePoint];

    expect(matches(withPoints([start, end]))).toBe(true);
    expect(matches(withPoints([start, end], true))).toBe(false);
    expect(matches(withPoints([start, end, start]))).toBe(false);
    expect(matches(withPoints([start, { ...end, type: 'CURVE', inHandle: [50, 50] }]))).toBe(false);
  });
});
