import { createMemo, For, onSettled } from 'solid-js';
import {
  boundsToXYWH,
  computeSVGPath,
  Editor,
  Handle,
  type EditorImplementationProps,
  type Polyline,
  type Shape
} from '@annotorious/core-image';
import { movePolyline } from '../path/path-utils';
import { CORNERS, resizePolyline, type Corner } from './resize';

import './freehand-editor.css';

/** Min. width and height of the shape, in screen pixels **/
const MIN_SIZE = 5;

const asPolyline = (shape: Shape): Polyline => {
  if (shape.type !== 'POLYLINE')
    throw new Error('Freehand editor requires a polyline shape');
  return shape;
}

/** Moves and resizes the entire shape. Individual points can't be edited. **/
export const FreehandEditor = (props: EditorImplementationProps) => {
  let isShiftPressed = false;

  const geom = createMemo(() => asPolyline(props.annotation.target.selector).geometry);

  const d = createMemo(() => computeSVGPath(geom()));

  const box = createMemo(() => {
    const { x, y, w, h } = boundsToXYWH(geom().bounds);
    return { x, y, width: w, height: h };
  });

  const pathClass = () => geom().closed ? 'closed' : 'open';

  const editShape = (shape: Shape, handle: string, delta: [number, number]): Shape => {
    const polyline = asPolyline(shape);
    if (handle === 'SHAPE') return movePolyline(polyline, delta);

    return resizePolyline(polyline, handle as Corner, delta, {
      keepProportions: isShiftPressed,
      minSize: MIN_SIZE / props.viewportScale
    });
  }

  onSettled(() => {
    const onKey = (evt: KeyboardEvent) => { isShiftPressed = evt.shiftKey; };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  });

  const getPosition = (corner: Corner) => {
    const { minX, minY, maxX, maxY } = geom().bounds;
    return {
      x: corner.endsWith('LEFT') ? minX : maxX,
      y: corner.startsWith('TOP') ? minY : maxY
    };
  }

  return (
    <Editor
      target={props.annotation.target}
      transform={props.transform}
      editShape={editShape}
      onChange={props.onChange}
      onGrab={props.onGrab}
      onRelease={props.onRelease}>
      {grab => (
        <>
          <rect class="a9s-freehand-box-bg" {...box()} />
          <rect class="a9s-freehand-box-fg" {...box()} />

          <path class={['a9s-outer a9s-freehand-stroke', pathClass()]} d={d()} />
          <path class={['a9s-inner a9s-freehand-stroke', pathClass()]} style={props.computedStyle} d={d()} />

          <path
            class="a9s-stroke-buffer a9s-shape-handle"
            onPointerDown={grab('SHAPE')}
            d={d()} />

          <For each={CORNERS}>
            {corner => (
              <Handle
                class={`a9s-corner-handle-${corner.replace('_', '').toLowerCase()}`}
                x={getPosition(corner).x} y={getPosition(corner).y}
                scale={props.viewportScale}
                onPointerDown={grab(corner)} />
            )}
          </For>
        </>
      )}
    </Editor>
  )

}
