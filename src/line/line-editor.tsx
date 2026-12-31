import { createMemo, For } from 'solid-js';
import {
  Editor,
  Handle,
  type EditorImplementationProps,
  type Polyline,
  type Shape
} from '@annotorious/core-image';
import { movePolyline } from '../path/path-utils';
import { createShiftKey } from '../utils';
import { moveEndPoint } from './line-utils';

const asPolyline = (shape: Shape): Polyline => {
  if (shape.type !== 'POLYLINE')
    throw new Error('Line editor requires a polyline shape');
  return shape;
}

/** Moves a line, or its end points. Unlike in the path editor, a line always stays a line. **/
export const LineEditor = (props: EditorImplementationProps) => {
  const isShiftPressed = createShiftKey();

  const points = createMemo(() => asPolyline(props.annotation.target.selector).geometry.points);

  const coords = createMemo(() => {
    const [start, end] = points();
    if (!start || !end) throw new Error('Line editor requires two points');

    return { x1: start.point[0], y1: start.point[1], x2: end.point[0], y2: end.point[1] };
  });

  const editShape = (shape: Shape, handle: string, delta: [number, number]): Shape => {
    const line = asPolyline(shape);

    return handle === 'SHAPE'
      ? movePolyline(line, delta)
      : moveEndPoint(line, handle === 'START' ? 0 : 1, delta, isShiftPressed());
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
          <line class="a9s-outer" {...coords()} />
          <line class="a9s-inner" style={props.computedStyle} {...coords()} />

          <line
            class="a9s-stroke-buffer a9s-shape-handle"
            onPointerDown={grab('SHAPE')}
            {...coords()} />

          <For each={points()} keyed={false}>
            {(pt, index) => (
              <Handle
                class="a9s-corner-handle"
                x={pt().point[0]} y={pt().point[1]}
                scale={props.viewportScale}
                onPointerDown={grab(index === 0 ? 'START' : 'END')} />
            )}
          </For>
        </>
      )}
    </Editor>
  )

}
