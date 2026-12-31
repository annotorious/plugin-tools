import { describe, expect, it } from 'vitest';
import { parseSVGSelector, serializeSVGSelector, type Polyline, type PolylinePoint } from '@annotorious/core-image';
import { isLine, LineTool, toLine } from '../src/line';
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
