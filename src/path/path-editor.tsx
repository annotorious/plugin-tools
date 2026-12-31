import { createMemo, createSignal, createUniqueId, For, onSettled, Show, type Accessor } from 'solid-js';
import {
  boundsToXYWH,
  computeSVGPath,
  Editor,
  Handle,
  isTouch,
  MidpointHandle,
  type EditorImplementationProps,
  type Grab,
  type Polyline,
  type Shape
} from '@annotorious/core-image';
import { BezierHandle } from './bezier-handle';
import {
  deletePoints,
  getPathMidpoint,
  insertCorner,
  moveCorner,
  moveHandle,
  movePolyline,
  relinkHandles,
  toggleCorner
} from './path-utils';

import './path.css';

/** Max. time (ms) between pointer down and up for a click/tap **/
const CLICK_THRESHOLD = 250;

/** Max. distance (screen px) to a midpoint or corner for midpoints to show **/
const MAX_HOVER_DISTANCE = 1000;

/** Min. distance (screen px) between midpoint and corner for midpoints to show **/
const MIN_CORNER_DISTANCE = 12;

/** Size of the gap in the path (screen px) underneath the midpoint handle **/
const MIDPOINT_SIZE = 4.5;

export const PathEditor = (props: EditorImplementationProps) => {
  let container!: SVGGElement;
  let svg: SVGSVGElement;
  let lastHandleClick: number | undefined;
  let isAltPressed = false;

  const [selectedCorners, setSelectedCorners] = createSignal<number[]>([]);
  const [visibleMidpoint, setVisibleMidpoint] = createSignal<number>();
  const [isHandleHovered, setIsHandleHovered] = createSignal(false);

  const maskId = `path-mask-${createUniqueId()}`;

  const polyline = createMemo(() => {
    const shape = props.annotation.target.selector;
    if (shape.type !== 'POLYLINE')
      throw new Error('Path editor requires a polyline shape');
    return shape;
  });

  const geom = createMemo(() => polyline().geometry);

  const d = createMemo(() => computeSVGPath(geom()));

  const pathClass = () => geom().closed ? 'closed' : 'open';

  const mask = createMemo(() => boundsToXYWH(geom().bounds, MIDPOINT_SIZE / props.viewportScale));

  // Midpoint n sits between point n and the next one
  const midpoints = createMemo(() => {
    if (isTouch) return [];

    const { points, closed } = geom();

    return points.flatMap((start, idx) => {
      const end = points[idx + 1] ?? (closed ? points[0] : undefined);
      if (!end) return [];

      const point = getPathMidpoint(start, end);

      const distance = Math.hypot(end.point[0] - point[0], end.point[1] - point[1]);
      return [{ point, visible: distance > MIN_CORNER_DISTANCE / props.viewportScale }];
    });
  });

  const midpoint = createMemo(() => {
    const index = visibleMidpoint();
    return index === undefined || isHandleHovered() ? undefined : midpoints()[index];
  });

  // Bezier handles show only when a single point is selected, and is a curve
  const selectedCurve = createMemo(() => {
    const [index, ...others] = selectedCorners();
    if (index === undefined || others.length > 0) return;

    const corner = geom().points[index];
    return corner?.type === 'CURVE' ? { corner, index } : undefined;
  });

  const inHandle = createMemo(() => selectedCurve()?.corner.inHandle);

  const outHandle = createMemo(() => selectedCurve()?.corner.outHandle);

  const onChange = (updated: Polyline) =>
    props.onChange({ ...props.annotation.target, selector: updated });

  /** The SVG element keeps losing focus when interacting with shapes **/
  const reclaimFocus = () => {
    if (document.activeElement !== svg) svg.focus();
  }

  /** Determine visible midpoint, if any **/
  const onPointerMove = (evt: PointerEvent) => {
    const { points } = geom();

    const candidates = midpoints()
      .map((value, index) => ({ ...value, index }))
      .filter(m => m.visible);

    if (selectedCorners().length || !points.length || !candidates.length) {
      setVisibleMidpoint(undefined);
      return;
    }

    const [x, y] = props.transform.toImageCoordinates(evt);
    const distanceSq = (pt: [number, number]) => (pt[0] - x) ** 2 + (pt[1] - y) ** 2;

    const closest = candidates.reduce((a, b) => distanceSq(a.point) < distanceSq(b.point) ? a : b);

    // Show if the mouse is near enough to the midpoint, or any
    // of the corners (basically a poor man's shape buffering)
    const threshold = (MAX_HOVER_DISTANCE / props.viewportScale) ** 2;

    const isNear = distanceSq(closest.point) < threshold ||
      points.some(({ point }) => distanceSq(point) < threshold);

    setVisibleMidpoint(isNear ? closest.index : undefined);
  }

  const onShapePointerUp = () => {
    setSelectedCorners([]);
    reclaimFocus();
  }

  /** Updates state, waiting for potential click **/
  const onHandlePointerDown = (evt: PointerEvent) => {
    setIsHandleHovered(true);
    evt.preventDefault();
    evt.stopPropagation();
    lastHandleClick = performance.now();
  }

  /** Selection handling logic **/
  const onHandlePointerUp = (index: number, evt: PointerEvent) => {
    // Drag, not click
    if (lastHandleClick === undefined || performance.now() - lastHandleClick > CLICK_THRESHOLD) return;

    const selected = selectedCorners();
    const isSelected = selected.includes(index);

    if (selected.length > 0 && (evt.metaKey || evt.ctrlKey || evt.shiftKey)) {
      setSelectedCorners(isSelected
        ? selected.filter(i => i !== index)
        : [...selected, index]);
    } else {
      onChange(toggleCorner(polyline(), index, props.viewportScale));

      // Ensure the toggled corner is selected, and deselect others
      setSelectedCorners([index]);
    }

    reclaimFocus();
  }

  const onDoubleClick = (index: number) => {
    const updated = relinkHandles(polyline(), index);
    if (updated !== polyline()) onChange(updated);
  }

  const editShape = (shape: Shape, handle: string, delta: [number, number]): Shape => {
    if (shape.type !== 'POLYLINE')
      throw new Error('Path editor requires a polyline shape');

    reclaimFocus();

    // SHAPE, CORNER-{idx}, IN-{idx} or OUT-{idx}
    const [type, idx] = handle.split('-');

    switch (type) {
      case 'SHAPE':
        return movePolyline(shape, delta);
      case 'CORNER':
        return moveCorner(shape, Number(idx), delta);
      case 'IN':
      case 'OUT':
        return moveHandle(shape, Number(idx), type, delta, isAltPressed);
      default:
        return shape;
    }
  }

  const onGrabMidpoint = (grab: Grab, midpoint: Accessor<{ point: [number, number] }>) => (evt: PointerEvent) => {
    evt.stopPropagation();

    const index = visibleMidpoint();
    if (index === undefined) return;

    const updated = insertCorner(polyline(), index, midpoint().point);

    // The midpoint handle will disappear: capture the pointer on the editor instead
    const editor = container.querySelector('.a9s-editor');
    if (!editor) throw new Error('Path editor is not mounted');

    grab(`CORNER-${index + 1}`, updated, editor)(evt);

    onChange(updated);
  }

  const onDeleteSelected = (evt: KeyboardEvent) => {
    if (evt.key !== 'Delete' && evt.key !== 'Backspace') return;

    const selected = selectedCorners();
    if (!selected.length) return;

    evt.preventDefault();

    const updated = deletePoints(polyline(), selected);
    if (!updated) return;

    setSelectedCorners([]);
    onChange(updated);
  }

  onSettled(() => {
    const parent = container.closest('svg');
    if (!parent) throw new Error('Path editor must be mounted inside an SVG element');

    svg = parent;

    const onKey = (evt: KeyboardEvent) => { isAltPressed = evt.altKey; };

    svg.addEventListener('pointermove', onPointerMove);
    svg.addEventListener('keydown', onDeleteSelected);

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    return () => {
      svg.removeEventListener('pointermove', onPointerMove);
      svg.removeEventListener('keydown', onDeleteSelected);

      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  });

  return (
    <g ref={container}>
      <Editor
        target={props.annotation.target}
        transform={props.transform}
        editShape={editShape}
        onChange={props.onChange}
        onGrab={props.onGrab}
        onRelease={props.onRelease}>
        {grab => (
          <>
            <defs>
              <Show when={midpoint()}>
                {m => (
                  // User space units: horizontal and vertical lines have an empty bounding box
                  <mask
                    id={maskId}
                    maskUnits="userSpaceOnUse"
                    x={mask().x} y={mask().y} width={mask().w} height={mask().h}>
                    <rect class="mask-bg" x={mask().x} y={mask().y} width={mask().w} height={mask().h} />
                    <circle class="mask-fg" cx={m().point[0]} cy={m().point[1]} r={MIDPOINT_SIZE / props.viewportScale} />
                  </mask>
                )}
              </Show>
            </defs>

            <g mask={midpoint() ? `url(#${maskId})` : undefined}>
              <path
                class={['a9s-outer', pathClass()]}
                onPointerDown={grab('SHAPE')}
                onPointerUp={onShapePointerUp}
                d={d()} />

              <path
                class={['a9s-inner a9s-shape-handle', pathClass()]}
                style={props.computedStyle}
                onPointerDown={grab('SHAPE')}
                onPointerUp={onShapePointerUp}
                d={d()} />
            </g>

            <Show when={inHandle()}>
              {handle => (
                <BezierHandle
                  corner={selectedCurve()?.corner.point ?? handle()}
                  controlPoint={handle()}
                  scale={props.viewportScale}
                  onPointerDown={evt => grab(`IN-${selectedCurve()?.index}`)(evt)} />
              )}
            </Show>

            <Show when={outHandle()}>
              {handle => (
                <BezierHandle
                  corner={selectedCurve()?.corner.point ?? handle()}
                  controlPoint={handle()}
                  scale={props.viewportScale}
                  onPointerDown={evt => grab(`OUT-${selectedCurve()?.index}`)(evt)} />
              )}
            </Show>

            <For each={geom().points} keyed={false}>
              {(pt, index) => (
                <Handle
                  class="a9s-corner-handle"
                  x={pt().point[0]} y={pt().point[1]}
                  scale={props.viewportScale}
                  selected={selectedCorners().includes(index)}
                  onDblClick={() => onDoubleClick(index)}
                  onPointerEnter={() => setIsHandleHovered(true)}
                  onPointerLeave={() => setIsHandleHovered(false)}
                  onPointerDown={evt => { onHandlePointerDown(evt); grab(`CORNER-${index}`)(evt); }}
                  onPointerUp={evt => onHandlePointerUp(index, evt)} />
              )}
            </For>

            <Show when={midpoint()}>
              {m => (
                <MidpointHandle
                  x={m().point[0]} y={m().point[1]}
                  scale={props.viewportScale}
                  onPointerDown={onGrabMidpoint(grab, m)} />
              )}
            </Show>
          </>
        )}
      </Editor>
    </g>
  )

}
