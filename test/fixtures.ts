import { createRoot, flush, type Component } from 'solid-js';
import { vi } from 'vitest';
import { IdentityTransform, type DrawingMode, type DrawingToolProps, type Shape } from '@annotorious/core-image';

/** Mounts a drawing tool without an annotator, and simulates events **/
export const setupTool = (Tool: Component<DrawingToolProps>, drawingMode: DrawingMode) => {
  const listeners = new Map<string, EventListener>();

  const onStart = vi.fn<(shape: Shape) => void>();
  const onUpdate = vi.fn<(shape: Shape) => void>();
  const onCancel = vi.fn<() => void>();
  const onComplete = vi.fn<(shape: Shape) => void>();

  const dispose = createRoot(dispose => {
    Tool({
      drawingMode,
      viewportScale: 1,
      transform: IdentityTransform,
      addEventListener: (type, listener) => { listeners.set(type, listener); },
      onStart,
      onUpdate,
      onCancel,
      onComplete
    });
    return dispose;
  });

  flush();

  /** Unlike `send`, this doesn't flush, as if more events followed in the same task **/
  const dispatch = (type: string, x = 0, y = 0, extra: Record<string, unknown> = {}) => {
    const event = Object.assign(new Event(type), {
      offsetX: x, offsetY: y, clientX: x, clientY: y,
      pointerType: 'mouse',
      pointerId: 1,
      button: 0,
      isPrimary: true,
      shiftKey: false,
      ctrlKey: false,
      ...extra
    });
    const stopped = vi.spyOn(event, 'stopImmediatePropagation');
    listeners.get(type)?.(event);
    return { stopped };
  }

  const send = (...args: Parameters<typeof dispatch>) => {
    const result = dispatch(...args);
    flush();
    return result;
  }

  const click = (x: number, y: number) => {
    send('pointermove', x, y);
    send('pointerdown', x, y);
    return send('pointerup', x, y);
  }

  const drag = (from: [number, number], to: [number, number], extra: Record<string, unknown> = {}) => {
    send('pointerdown', ...from, extra);
    send('pointermove', ...to, extra);
    return send('pointerup', ...to, extra);
  }

  return { dispatch, send, click, drag, onStart, onUpdate, onCancel, onComplete, dispose };
}
