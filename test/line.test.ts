import { describe, expect, it } from 'vitest';
import { parseSVGSelector, serializeSVGSelector } from '@annotorious/core-image';
import { LineTool } from '../src/line';
import { setupTool } from './fixtures';

const LINE = {
  type: 'POLYLINE',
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

  it('survives an SVG selector roundtrip', () => {
    const { drag, onComplete, dispose } = setupTool(LineTool, 'drag');
    drag([10, 40], [90, 20]);

    const line = onComplete.mock.lastCall![0];
    const parsed = parseSVGSelector(serializeSVGSelector(line));
    expect(parsed).toMatchObject(LINE);
    dispose();
  });
});
