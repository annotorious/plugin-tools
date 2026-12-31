import { createSignal, onSettled, Show, untrack } from 'solid-js';
import { distance, type DrawingToolProps } from '@annotorious/core-image';
import { snapTo45Degrees } from '../utils';
import { toLine } from './line-utils';

type Vertex = [number, number];

/** Both PointerEvents and KeyboardEvents report the state of modifier keys **/
type Modifiers = Pick<MouseEvent, 'shiftKey'>;

export const LineTool = (props: DrawingToolProps) => {
  let lastPointerDown: { pointerId: number, timeStamp: number, x: number, y: number } | undefined;

  let origin: Vertex | undefined;

  // Pointer position, before snapping
  let pointer: Vertex | undefined;

  // Start and end point of the line currently being drawn, if any
  const [line, setLine] = createSignal<{ start: Vertex, end: Vertex }>();

  const startDrawing = (pt: Vertex) => {
    // Local state is only committed once the store accepted the draft
    props.onStart(toLine(pt, pt));

    origin = pt;
    pointer = pt;
    setLine({ start: pt, end: pt });
  }

  const updateDrawing = (evt: Modifiers) => {
    if (!origin || !pointer) return;

    const end = evt.shiftKey ? snapTo45Degrees(origin, pointer) : pointer;
    setLine({ start: origin, end });
    props.onUpdate(toLine(origin, end));
  }

  const resetState = () => {
    origin = undefined;
    pointer = undefined;
    setLine(undefined);
  }

  const cancelDrawing = () => {
    lastPointerDown = undefined;
    const wasDrawing = Boolean(origin);
    resetState();
    if (wasDrawing) props.onCancel();
  }

  const stopDrawing = (pt: Vertex, evt: Modifiers) => {
    if (!origin) return;

    const end = evt.shiftKey ? snapTo45Degrees(origin, pt) : pt;

    // Require 4 pixels minimum
    if (distance(origin, end) > 4) {
      const final = toLine(origin, end);
      resetState(); // before onComplete, which may throw or trigger observers
      props.onComplete(final);
    } else {
      cancelDrawing();
    }
  }

  const onPointerDown = (event: Event) => {
    const evt = event as PointerEvent;

    // Drag mode: a second pointer must not restart or hijack a drawing
    if (props.drawingMode === 'drag' && origin) return;

    lastPointerDown = {
      pointerId: evt.pointerId,
      timeStamp: evt.timeStamp,
      x: evt.clientX,
      y: evt.clientY
    };

    if (props.drawingMode === 'drag')
      startDrawing(props.transform.toImageCoordinates(evt));
  }

  const onPointerMove = (event: Event) => {
    if (!origin) return;

    const evt = event as PointerEvent;
    pointer = props.transform.toImageCoordinates(evt);
    updateDrawing(evt);
  }

  const onPointerUp = (event: Event) => {
    const evt = event as PointerEvent;
    if (!lastPointerDown || lastPointerDown.pointerId !== evt.pointerId) return;

    const timeDifference = evt.timeStamp - lastPointerDown.timeStamp;
    const moved = Math.hypot(evt.clientX - lastPointerDown.x, evt.clientY - lastPointerDown.y);

    lastPointerDown = undefined;

    const pt = props.transform.toImageCoordinates(evt);

    if (props.drawingMode === 'click') {
      // Not a single click - ignore
      if (timeDifference > 300 || moved >= 5) return;

      if (origin)
        stopDrawing(pt, evt);
      else
        startDrawing(pt);
    } else if (origin) {
      if (moved >= 5) {
        evt.stopImmediatePropagation();
        stopDrawing(pt, evt);
      } else {
        cancelDrawing();
      }
    }
  }

  const onPointerCancel = (event: Event) => {
    const evt = event as PointerEvent;
    if (!lastPointerDown || lastPointerDown.pointerId !== evt.pointerId) return;

    lastPointerDown = undefined;
    if (props.drawingMode === 'drag') cancelDrawing();
  }

  untrack(() => {
    props.addEventListener('pointerdown', onPointerDown);
    props.addEventListener('pointermove', onPointerMove);
    props.addEventListener('pointerup', onPointerUp, true);
    props.addEventListener('pointercancel', onPointerCancel, true);
  });

  // Update right away when SHIFT changes, rather than on the next move
  onSettled(() => {
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === 'Shift') updateDrawing(evt);
    }

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  });

  return (
    <g class="a9s-annotation a9s-rubberband">
      <Show when={line()}>
        {l => (
          <>
            <line
              class="a9s-outer"
              x1={l().start[0]} y1={l().start[1]} x2={l().end[0]} y2={l().end[1]} />

            <line
              class="a9s-inner"
              x1={l().start[0]} y1={l().start[1]} x2={l().end[0]} y2={l().end[1]} />
          </>
        )}
      </Show>
    </g>
  )

}
