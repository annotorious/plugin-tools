import { flush } from 'solid-js';
import { describe, expect, it } from 'vitest';
import type { Ellipse } from '@annotorious/core-image';
import { EllipseTool } from '../src/ellipse';
import { ellipseFromDrag } from '../src/ellipse/ellipse-utils';
import { setupTool } from './fixtures';

const bounds = (minX: number, minY: number, maxX: number, maxY: number) => ({ minX, minY, maxX, maxY });

describe('ellipseFromDrag', () => {
  it('fits the ellipse between origin and anchor, in any direction', () => {
    const opts = { circle: false, centered: false };
    const expected: Ellipse = {
      type: 'ELLIPSE',
      geometry: { cx: 30, cy: 20, rx: 20, ry: 10, bounds: bounds(10, 10, 50, 30) }
    };

    expect(ellipseFromDrag([10, 10], [50, 30], opts)).toEqual(expected);
    expect(ellipseFromDrag([50, 30], [10, 10], opts)).toEqual(expected);
  });

  it('constrains to a circle that stays anchored at the origin', () => {
    const opts = { circle: true, centered: false };
    expect(ellipseFromDrag([100, 100], [140, 110], opts).geometry.bounds).toEqual(bounds(100, 100, 140, 140));
    expect(ellipseFromDrag([100, 100], [90, 50], opts).geometry.bounds).toEqual(bounds(50, 50, 100, 100));
  });

  it('draws from the center outward', () => {
    expect(ellipseFromDrag([100, 100], [120, 90], { circle: false, centered: true }).geometry)
      .toEqual({ cx: 100, cy: 100, rx: 20, ry: 10, bounds: bounds(80, 90, 120, 110) });

    expect(ellipseFromDrag([100, 100], [120, 90], { circle: true, centered: true }).geometry)
      .toEqual({ cx: 100, cy: 100, rx: 20, ry: 20, bounds: bounds(80, 80, 120, 120) });
  });
});

describe('ellipse tool', () => {
  it('draws in drag mode', () => {
    const { drag, onStart, onUpdate, onComplete, dispose } = setupTool(EllipseTool, 'drag');

    const { stopped } = drag([10, 10], [50, 30]);

    expect(onStart).toHaveBeenCalledOnce();
    expect(onUpdate).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledExactlyOnceWith({
      type: 'ELLIPSE',
      geometry: { cx: 30, cy: 20, rx: 20, ry: 10, bounds: bounds(10, 10, 50, 30) }
    });
    expect(stopped).toHaveBeenCalled();
    dispose();
  });

  it('draws in click mode', () => {
    const { click, onComplete, dispose } = setupTool(EllipseTool, 'click');

    click(10, 10);
    expect(onComplete).not.toHaveBeenCalled();

    click(50, 30);
    expect(onComplete).toHaveBeenCalledOnce();
    dispose();
  });

  it('cancels on a click in drag mode, and lets the click through', () => {
    const { drag, onCancel, onComplete, dispose } = setupTool(EllipseTool, 'drag');

    const { stopped } = drag([10, 10], [12, 12]);

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    expect(stopped).not.toHaveBeenCalled();
    dispose();
  });

  it('reacts to modifier keys without a pointer move', () => {
    const { send, onUpdate, dispose } = setupTool(EllipseTool, 'drag');

    send('pointerdown', 100, 100);
    send('pointermove', 140, 110);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
    flush();
    expect(onUpdate.mock.lastCall![0].geometry.bounds).toEqual(bounds(100, 100, 140, 140));

    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift' }));
    flush();
    expect(onUpdate.mock.lastCall![0].geometry.bounds).toEqual(bounds(100, 100, 140, 110));

    dispose();
    onUpdate.mockClear();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
    expect(onUpdate).not.toHaveBeenCalled();
  });
});
