import { createMemo, createSignal, flush, onCleanup, onSettled, Show, untrack } from 'solid-js';
import {
  boundsFromPoints,
  distance,
  pointsToSVGPath,
  type DrawingToolProps,
  type Polyline
} from '@annotorious/core-image';
import { snapTo45Degrees } from '../utils';

type Vertex = [number, number];

/** Max. distance to an existing point, in screen pixels, for snapping to it **/
const SNAP_DISTANCE = 20;

/** Touch: time (ms) the user needs to keep the finger in place to finish the path **/
const TOUCH_PAUSE_LIMIT = 1500;

const toPolyline = (vertices: Vertex[], closed = false): Polyline => ({
  type: 'POLYLINE',
  geometry: {
    points: vertices.map(point => ({ type: 'CORNER', point })),
    bounds: boundsFromPoints(vertices),
    ...(closed ? { closed } : {})
  }
});

/** Same interaction as the built-in polygon tool, except that paths can stay open **/
export const PathTool = (props: DrawingToolProps) => {
  const [points, setPoints] = createSignal<Vertex[]>([]);
  const [cursor, setCursor] = createSignal<Vertex>();
  const [isClosable, setIsClosable] = createSignal(false);

  let lastPointerDown: { pointerId: number, timeStamp: number, x: number, y: number } | undefined;
  let touchPauseTimer: ReturnType<typeof setTimeout> | undefined;

  // Pointer position, before snapping
  let pointer: Vertex | undefined;

  // Mouse and pen: the start is deferred until we know it isn't a double click
  let pendingMouseStart: Vertex | undefined;
  let recentlyCompleted = false;
  let ignorePointerUp = false;

  const d = createMemo(() => {
    const current = cursor();
    if (!current) return;

    return isClosable()
      ? pointsToSVGPath(points(), true)
      : pointsToSVGPath([...points(), current], false);
  });

  const reset = () => {
    pointer = undefined;
    setPoints([]);
    setCursor(undefined);
    setIsClosable(false);
  }

  const clearTouchTimer = () => {
    if (touchPauseTimer) clearTimeout(touchPauseTimer);
    touchPauseTimer = undefined;
  }

  /** Starts the draft first; local state is only committed once the store accepted it. **/
  const startDrawing = (point: Vertex) => {
    props.onStart(toPolyline([point]));
    setPoints([point]);
    setCursor(point);
  }

  /** Fires the deferred mouse/pen start. Resets the tool if the store refuses it. **/
  const flushPendingStart = () => {
    if (!pendingMouseStart) return;

    const start = pendingMouseStart;
    pendingMouseStart = undefined;

    try {
      props.onStart(toPolyline([start]));
    } catch (error) {
      reset();
      throw error;
    }
  }

  /** Abandons the current drawing. Only emits a cancel if a draft was actually started. **/
  const cancelDrawing = () => {
    clearTouchTimer();

    const hadDraft = points().length > 0 && !pendingMouseStart;
    pendingMouseStart = undefined;
    reset();

    if (hadDraft) props.onCancel();
  }

  const complete = (vertices: Vertex[], closed: boolean) => {
    clearTouchTimer();
    reset(); // before onComplete, which may throw or trigger observers
    recentlyCompleted = true;
    props.onComplete(toPolyline(vertices, closed));
  }

  const addPoint = (point: Vertex) => {
    const vertices = [...points(), point];
    setPoints(vertices);
    props.onUpdate(toPolyline([...vertices, point]));
  }

  const onDblClick = () => {
    // OpenSeadragon reports the second click and the double click in the same
    // task. Without flushing, the point added by the click isn't there yet.
    flush();

    if (!cursor()) return;

    // The second click of the double click added a duplicate final point
    const vertices = points().slice(0, -1);
    if (vertices.length < 2) return;

    complete(vertices, false);
  }

  /** Is the given point on top of the vertex, as seen on the screen? **/
  const isNear = (point: Vertex, vertex: Vertex) =>
    distance(point, vertex) * props.viewportScale < SNAP_DISTANCE;

  const onTouchPause = () => {
    const vertices = points();
    const current = cursor();
    const last = vertices.at(-1);

    // Don't finish during the initial drag
    if (!current || !last || vertices.length < 2) return;

    // Unlike after a double click, the current position isn't a point yet
    if (isClosable())
      complete([...vertices], true);
    else
      complete(isNear(current, last) ? [...vertices] : [...vertices, current], false);
  }

  const onPointerDown = (event: Event) => {
    const evt = event as PointerEvent;
    if (evt.button !== 0 || !evt.isPrimary) return;

    lastPointerDown = { pointerId: evt.pointerId, timeStamp: evt.timeStamp, x: evt.clientX, y: evt.clientY };

    if (props.drawingMode === 'drag' && points().length === 0) {
      const point = props.transform.toImageCoordinates(evt);

      // Mouse and pen click counts arrive on mousedown, not pointerdown.
      if (evt.pointerType === 'mouse' || evt.pointerType === 'pen') {
        setPoints([point]);
        setCursor(point);
        pendingMouseStart = point;
      } else {
        startDrawing(point);
      }
    }
  }

  const onMouseDown = (event: Event) => {
    if (!lastPointerDown) return;

    const evt = event as MouseEvent;
    ignorePointerUp = recentlyCompleted && evt.detail > 1;
    recentlyCompleted = false;

    if (ignorePointerUp) {
      pendingMouseStart = undefined;
      reset();
    } else {
      flushPendingStart();
    }
  }

  /** Moves the end of the path to the pointer, or closes it. Closing takes precedence over snapping. **/
  const updateCursor = (isShiftPressed: boolean) => {
    const vertices = points();
    const first = vertices[0];
    const last = vertices.at(-1);
    if (!first || !last || !pointer) return;

    const closable = vertices.length > 2 && isNear(pointer, first);
    const point = isShiftPressed ? snapTo45Degrees(last, pointer) : pointer;

    setCursor(point);
    setIsClosable(closable);
    props.onUpdate(closable ? toPolyline(vertices, true) : toPolyline([...vertices, point]));
  }

  const onPointerMove = (event: Event) => {
    const evt = event as PointerEvent;

    clearTouchTimer();

    if (!points().length) return;

    flushPendingStart();

    pointer = props.transform.toImageCoordinates(evt);
    updateCursor(evt.shiftKey);

    if (evt.pointerType === 'touch')
      touchPauseTimer = setTimeout(onTouchPause, TOUCH_PAUSE_LIMIT);
  }

  const onPointerUp = (event: Event) => {
    const evt = event as PointerEvent;

    clearTouchTimer();

    if (ignorePointerUp) {
      ignorePointerUp = false;
      lastPointerDown = undefined;
      return;
    }

    if (!lastPointerDown || lastPointerDown.pointerId !== evt.pointerId) return;

    const down = lastPointerDown;
    lastPointerDown = undefined;

    const current = cursor();
    const moved = distance([down.x, down.y], [evt.clientX, evt.clientY]);

    if (props.drawingMode === 'click') {
      // Not a single click - ignore
      if (evt.timeStamp - down.timeStamp > 300 || moved >= 5) return;

      if (isClosable())
        complete([...points()], true);
      else if (!points().length)
        startDrawing(props.transform.toImageCoordinates(evt));
      else if (current)
        addPoint(current);
    } else {
      if (!current) return;

      // A plain click right after the first point: not a drag, drop the drawing
      if (points().length === 1 && moved < 5) {
        cancelDrawing();
        return;
      }

      flushPendingStart();

      // This click belongs to the tool, and should not select annotations
      evt.stopImmediatePropagation();

      if (isClosable())
        complete([...points()], true);
      else
        addPoint(current);
    }
  }

  const onPointerCancel = (event: Event) => {
    const evt = event as PointerEvent;
    if (!lastPointerDown || lastPointerDown.pointerId !== evt.pointerId) return;

    lastPointerDown = undefined;

    if (props.drawingMode === 'drag' && points().length === 1)
      cancelDrawing();
    else
      clearTouchTimer();
  }

  const onKeyDown = (event: Event) => {
    if ((event as KeyboardEvent).key !== 'Escape' || !points().length) return;
    cancelDrawing();
  }

  untrack(() => {
    props.addEventListener('pointerdown', onPointerDown, true);
    props.addEventListener('mousedown', onMouseDown, true);
    props.addEventListener('pointermove', onPointerMove);
    props.addEventListener('pointerup', onPointerUp, true);
    props.addEventListener('pointercancel', onPointerCancel, true);
    props.addEventListener('dblclick', onDblClick, true);
    props.addEventListener('keydown', onKeyDown);
  });

  // Update right away when SHIFT changes, rather than on the next move
  onSettled(() => {
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === 'Shift') updateCursor(evt.shiftKey);
    }

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  });

  onCleanup(clearTouchTimer);

  return (
    <g class="a9s-annotation a9s-rubberband">
      <Show when={d()}>
        {d => (
          <>
            <path class={['a9s-outer', isClosable() ? 'closed' : 'open']} d={d()} />
            <path class={['a9s-inner', isClosable() ? 'closed' : 'open']} d={d()} />

            <Show when={isClosable() && points()[0]}>
              {first => (
                <circle
                  class="a9s-polygon-close-handle"
                  cx={first()[0]} cy={first()[1]}
                  r={4 / props.viewportScale} />
              )}
            </Show>
          </>
        )}
      </Show>
    </g>
  )

}
