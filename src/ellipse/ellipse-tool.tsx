import { createMemo, createSignal, createUniqueId, onSettled, Show, untrack } from 'solid-js';
import { boundsToXYWH, type DrawingToolProps, type Ellipse } from '@annotorious/core-image';
import { ellipseFromDrag } from './ellipse-utils';

import './ellipse-tool.css';

/** Both PointerEvents and KeyboardEvents report the state of modifier keys **/
type Modifiers = Pick<MouseEvent, 'shiftKey' | 'ctrlKey'>;

export const EllipseTool = (props: DrawingToolProps) => {
  let lastPointerDown: { pointerId: number, timeStamp: number, x: number, y: number } | undefined;

  let origin: [number, number] | undefined;
  let anchor: [number, number] | undefined;

  // The ellipse currently being drawn, if any
  const [ellipse, setEllipse] = createSignal<Ellipse>();

  const maskId = `ellipse-mask-${createUniqueId()}`;

  const shape = (from: [number, number], to: [number, number], evt: Modifiers) =>
    ellipseFromDrag(from, to, { circle: evt.shiftKey, centered: evt.ctrlKey });

  const startDrawing = (pt: [number, number], evt: Modifiers) => {
    const initial = shape(pt, pt, evt);

    // Local state is only committed once the store accepted the draft
    props.onStart(initial);

    origin = pt;
    anchor = pt;
    setEllipse(initial);
  }

  const updateDrawing = (evt: Modifiers) => {
    if (!origin || !anchor) return;

    const updated = shape(origin, anchor, evt);
    setEllipse(updated);
    props.onUpdate(updated);
  }

  const resetState = () => {
    origin = undefined;
    anchor = undefined;
    setEllipse(undefined);
  }

  const cancelDrawing = () => {
    lastPointerDown = undefined;
    const wasDrawing = Boolean(origin);
    resetState();
    if (wasDrawing) props.onCancel();
  }

  const stopDrawing = (end: [number, number], evt: Modifiers) => {
    if (!origin) return;

    const final = shape(origin, end, evt);
    const { rx, ry } = final.geometry;

    // Require 4x4 pixels minimum
    if (4 * rx * ry > 15) {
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
      startDrawing(props.transform.toImageCoordinates(evt), evt);
  }

  const onPointerMove = (event: Event) => {
    if (!origin) return;

    const evt = event as PointerEvent;
    anchor = props.transform.toImageCoordinates(evt);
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
        startDrawing(pt, evt);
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

  // Update right away when SHIFT or CTRL change, rather than on the next move
  onSettled(() => {
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === 'Shift' || evt.key === 'Control')
        updateDrawing(evt);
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
      <Show when={ellipse()}>
        {current => {
          const geom = () => current().geometry;
          const mask = createMemo(() => boundsToXYWH(geom().bounds, 2 / props.viewportScale));

          return (
            <>
              <defs>
                <mask id={maskId} class="a9s-rubberband-ellipse-mask">
                  <rect x={mask().x} y={mask().y} width={mask().w} height={mask().h} />
                  <ellipse cx={geom().cx} cy={geom().cy} rx={geom().rx} ry={geom().ry} />
                </mask>
              </defs>

              <ellipse
                class="a9s-outer"
                mask={`url(#${maskId})`}
                cx={geom().cx} cy={geom().cy} rx={geom().rx} ry={geom().ry} />

              <ellipse
                class="a9s-inner"
                cx={geom().cx} cy={geom().cy} rx={geom().rx} ry={geom().ry} />
            </>
          )
        }}
      </Show>
    </g>
  )

}
