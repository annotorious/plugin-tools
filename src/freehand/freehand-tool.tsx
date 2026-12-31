import { createSignal, Show, untrack } from 'solid-js';
import { distance, pointsToSVGPath, type DrawingToolProps } from '@annotorious/core-image';
import { strokeToPolyline, toPolyline } from './freehand-utils';

import '../path/path.css';

type Vertex = [number, number];

// All distances are in screen pixels

/** Strokes that stay within this distance from the start are clicks **/
const CLICK_THRESHOLD = 5;

/** Min. distance between two points of the stroke **/
const MIN_POINT_DISTANCE = 2;

/** Max. difference between the stroke and the final shape **/
const SIMPLIFY_TOLERANCE = 1;

/**
 * Follows the pointer while it is pressed. Always creates an open polyline,
 * even if the stroke returns to its start.
 */
export const FreehandTool = (props: DrawingToolProps) => {
  let activePointer: number | undefined;

  let points: Vertex[] = [];

  // Farthest distance from the start, so far
  let extent = 0;

  // SVG path of the stroke currently being drawn, if any
  const [stroke, setStroke] = createSignal<string>();

  const screenDistance = (a: Vertex, b: Vertex) => distance(a, b) * props.viewportScale;

  const reset = () => {
    activePointer = undefined;
    points = [];
    extent = 0;
    setStroke(undefined);
  }

  const cancelDrawing = () => {
    reset();
    props.onCancel();
  }

  /** Returns true if the point is far enough from the previous one to make a difference **/
  const addPoint = (point: Vertex) => {
    const first = points[0];
    const last = points.at(-1);
    if (!first || !last || screenDistance(last, point) < MIN_POINT_DISTANCE) return false;

    points.push(point);
    extent = Math.max(extent, screenDistance(first, point));
    return true;
  }

  const onPointerDown = (event: Event) => {
    const evt = event as PointerEvent;

    // A second pointer must not restart or hijack a drawing
    if (evt.button !== 0 || !evt.isPrimary || activePointer !== undefined) return;

    const start = props.transform.toImageCoordinates(evt);

    // Local state is only committed once the store accepted the draft
    props.onStart(toPolyline([start]));

    activePointer = evt.pointerId;
    points = [start];
  }

  const onPointerMove = (event: Event) => {
    const evt = event as PointerEvent;
    if (activePointer !== evt.pointerId) return;

    // Browsers report one move per frame. Fast strokes need the positions in between.
    const coalesced = evt.getCoalescedEvents?.() ?? [];

    const added = (coalesced.length > 0 ? coalesced : [evt])
      .map(e => addPoint(props.transform.toImageCoordinates(e)));

    if (!added.includes(true)) return;

    setStroke(pointsToSVGPath(points, false));
    props.onUpdate(toPolyline(points));
  }

  const onPointerUp = (event: Event) => {
    const evt = event as PointerEvent;
    if (activePointer !== evt.pointerId) return;

    addPoint(props.transform.toImageCoordinates(evt));

    // Let clicks through, so that they can select annotations
    if (extent < CLICK_THRESHOLD) {
      cancelDrawing();
      return;
    }

    // Strokes may end where they started: without this, they'd count as clicks
    evt.stopImmediatePropagation();

    const shape = strokeToPolyline(points, SIMPLIFY_TOLERANCE / props.viewportScale);
    reset(); // before onComplete, which may throw or trigger observers
    props.onComplete(shape);
  }

  const onPointerCancel = (event: Event) => {
    if (activePointer === (event as PointerEvent).pointerId) cancelDrawing();
  }

  untrack(() => {
    props.addEventListener('pointerdown', onPointerDown);
    props.addEventListener('pointermove', onPointerMove);
    props.addEventListener('pointerup', onPointerUp, true);
    props.addEventListener('pointercancel', onPointerCancel, true);
  });

  return (
    <g class="a9s-annotation a9s-rubberband">
      <Show when={stroke()}>
        {d => (
          <>
            <path class="a9s-outer open" d={d()} />
            <path class="a9s-inner open" d={d()} />
          </>
        )}
      </Show>
    </g>
  )

}
