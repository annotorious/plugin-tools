import { describe, expect, it, vi } from 'vitest';
import type { Polyline } from '@annotorious/core-image';
import { PathTool } from '../src/path';
import { setupTool } from './fixtures';

const vertices = (shape: unknown) => (shape as Polyline).geometry.points.map(pt => pt.point);

describe('path tool', () => {
  it('finishes an open path on double click, without the duplicate point', () => {
    const { click, send, onStart, onComplete, dispose } = setupTool(PathTool, 'click');

    click(10, 10);
    click(90, 10);
    click(90, 90);
    click(90, 90);
    send('dblclick', 90, 90);

    expect(onStart).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();

    const shape = onComplete.mock.lastCall![0] as Polyline;
    expect(shape.type).toBe('POLYLINE');
    expect(shape.geometry.closed).toBeUndefined();
    expect(vertices(shape)).toEqual([[10, 10], [90, 10], [90, 90]]);
    expect(shape.geometry.bounds).toEqual({ minX: 10, minY: 10, maxX: 90, maxY: 90 });
    dispose();
  });

  it('keeps the last point if click and double click arrive in the same task', () => {
    const { click, dispatch, send, onComplete, dispose } = setupTool(PathTool, 'click');

    click(10, 10);
    click(90, 10);
    click(90, 90);

    // This is how OpenSeadragon forwards them
    send('pointerdown', 90, 90);
    dispatch('pointerup', 90, 90);
    dispatch('dblclick', 90, 90);

    expect(vertices(onComplete.mock.lastCall![0])).toEqual([[10, 10], [90, 10], [90, 90]]);
    dispose();
  });

  it('closes the path when clicking the first point', () => {
    const { click, onComplete, dispose } = setupTool(PathTool, 'click');

    click(10, 10);
    click(90, 10);
    click(90, 90);
    click(12, 12);

    const shape = onComplete.mock.lastCall![0] as Polyline;
    expect(shape.geometry.closed).toBe(true);
    expect(vertices(shape)).toEqual([[10, 10], [90, 10], [90, 90]]);
    dispose();
  });

  describe('with SHIFT', () => {
    const shift = { shiftKey: true };

    const setup = () => {
      const tool = setupTool(PathTool, 'click');

      const shiftClick = (x: number, y: number) => {
        tool.send('pointermove', x, y, shift);
        tool.send('pointerdown', x, y, shift);
        tool.send('pointerup', x, y, shift);
      }

      return { ...tool, shiftClick };
    }

    it('snaps each segment to 45 degrees, relative to the previous point', () => {
      const { click, send, shiftClick, onComplete, dispose } = setup();

      click(10, 10);
      shiftClick(90, 20);   // Snaps to 90, 10
      shiftClick(150, 80);  // Diagonal to 155, 75
      shiftClick(150, 80);
      send('dblclick', 150, 80, shift);

      expect(vertices(onComplete.mock.lastCall![0])).toEqual([[10, 10], [90, 10], [155, 75]]);
      dispose();
    });

    it('updates when the key is pressed or released, without moving the pointer', () => {
      const { click, send, onUpdate, dispose } = setup();
      const lastPoint = () => vertices(onUpdate.mock.lastCall![0]).at(-1);

      click(10, 10);
      send('pointermove', 90, 20);

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true }));
      expect(lastPoint()).toEqual([90, 10]);

      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', shiftKey: false }));
      expect(lastPoint()).toEqual([90, 20]);
      dispose();
    });

    it('can still close the path', () => {
      const { click, shiftClick, onComplete, dispose } = setup();

      click(10, 10);
      click(90, 10);
      click(120, 90);
      shiftClick(12, 14);

      const shape = onComplete.mock.lastCall![0] as Polyline;
      expect(shape.geometry.closed).toBe(true);
      expect(vertices(shape)).toEqual([[10, 10], [90, 10], [120, 90]]);
      dispose();
    });
  });

  it('starts with a drag in drag mode, and keeps clicks from selecting annotations', () => {
    const { drag, click, send, onStart, onComplete, dispose } = setupTool(PathTool, 'drag');

    expect(drag([10, 10], [90, 10]).stopped).toHaveBeenCalled();
    expect(click(90, 90).stopped).toHaveBeenCalled();
    click(90, 90);
    send('dblclick', 90, 90);

    expect(onStart).toHaveBeenCalledOnce();
    expect(vertices(onComplete.mock.lastCall![0])).toEqual([[10, 10], [90, 10], [90, 90]]);
    dispose();
  });

  it('drops the drawing after a plain click in drag mode', () => {
    const { drag, onCancel, onComplete, dispose } = setupTool(PathTool, 'drag');

    expect(drag([10, 10], [11, 11]).stopped).not.toHaveBeenCalled();

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onComplete).not.toHaveBeenCalled();
    dispose();
  });

  it('does not start a new path with the second click of a double click', () => {
    const { click, send, onStart, onComplete, dispose } = setupTool(PathTool, 'click');

    click(10, 10);
    click(90, 10);
    click(90, 90);
    click(10, 10);
    expect(onComplete).toHaveBeenCalledOnce();

    send('pointerdown', 10, 10);
    send('mousedown', 10, 10, { detail: 2 });
    send('pointerup', 10, 10);
    send('dblclick', 10, 10);

    expect(onStart).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledOnce();
    dispose();
  });

  it('cancels on Escape', () => {
    const { click, send, onCancel, onStart, dispose } = setupTool(PathTool, 'click');

    send('keydown', 0, 0, { key: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();

    click(10, 10);
    click(90, 10);
    send('keydown', 0, 0, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledOnce();

    click(50, 50);
    expect(onStart).toHaveBeenCalledTimes(2);
    dispose();
  });

  it('does not finish the path when the finger pauses during the initial drag', () => {
    vi.useFakeTimers();
    const { send, onComplete, dispose } = setupTool(PathTool, 'drag');

    send('pointerdown', 10, 10, { pointerType: 'touch' });
    send('pointermove', 90, 10, { pointerType: 'touch' });
    vi.advanceTimersByTime(1500);

    expect(onComplete).not.toHaveBeenCalled();
    dispose();
    vi.useRealTimers();
  });

  it('finishes the path when the finger stays in place, but not after unmounting', () => {
    vi.useFakeTimers();

    const draw = (holdAt: [number, number]) => {
      const tool = setupTool(PathTool, 'drag');
      const touch = { pointerType: 'touch' };
      tool.drag([10, 10], [90, 10], touch);
      tool.drag([90, 10], [90, 90], touch);
      tool.send('pointerdown', 90, 90, touch);
      tool.send('pointermove', ...holdAt, touch);
      return tool;
    }

    // Finger at a new position
    const first = draw([10, 90]);
    vi.advanceTimersByTime(1500);
    expect(vertices(first.onComplete.mock.lastCall![0])).toEqual([[10, 10], [90, 10], [90, 90], [10, 90]]);
    first.dispose();

    // Finger on the last point
    const second = draw([91, 92]);
    vi.advanceTimersByTime(1500);
    expect(vertices(second.onComplete.mock.lastCall![0])).toEqual([[10, 10], [90, 10], [90, 90]]);
    second.dispose();

    // Finger on the first point
    const third = draw([12, 12]);
    vi.advanceTimersByTime(1500);
    expect((third.onComplete.mock.lastCall![0] as Polyline).geometry.closed).toBe(true);
    third.dispose();

    const unmounted = draw([10, 90]);
    unmounted.dispose();
    vi.advanceTimersByTime(1500);
    expect(unmounted.onComplete).not.toHaveBeenCalled();

    vi.useRealTimers();
  });
});
