import { createMemo, createUniqueId } from 'solid-js';
import {
  boundsToXYWH,
  Editor,
  Handle,
  type EditorImplementationProps,
  type Shape
} from '@annotorious/core-image';
import { ellipseFromBounds } from './ellipse-utils';

export const EllipseEditor = (props: EditorImplementationProps) => {
  const maskId = `ellipse-mask-${createUniqueId()}`;

  const geom = createMemo(() => {
    const shape = props.annotation.target.selector;
    if (shape.type !== 'ELLIPSE')
      throw new Error('Ellipse editor requires an ellipse shape');
    return shape.geometry;
  });

  const mask = createMemo(() => boundsToXYWH(geom().bounds, 2 / props.viewportScale));

  const editShape = (ellipse: Shape, handle: string, delta: [number, number]): Shape => {
    if (ellipse.type !== 'ELLIPSE')
      throw new Error('Ellipse editor requires an ellipse shape');

    let { minX: x0, minY: y0, maxX: x1, maxY: y1 } = ellipse.geometry.bounds;

    const [dx, dy] = delta;

    switch (handle) {
      case 'SHAPE':
        x0 += dx;
        x1 += dx;
        y0 += dy;
        y1 += dy;
        break;
      case 'TOP':
        y0 += dy;
        break;
      case 'BOTTOM':
        y1 += dy;
        break;
      case 'LEFT':
        x0 += dx;
        break;
      case 'RIGHT':
        x1 += dx;
        break;
    }

    // Handles can be dragged past the opposite side
    const { geometry } = ellipseFromBounds({
      minX: Math.min(x0, x1),
      minY: Math.min(y0, y1),
      maxX: Math.max(x0, x1),
      maxY: Math.max(y0, y1)
    });

    return { ...ellipse, geometry: { ...ellipse.geometry, ...geometry } };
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
          <defs>
            <mask id={maskId}>
              <rect class="mask-bg" x={mask().x} y={mask().y} width={mask().w} height={mask().h} />
              <ellipse class="mask-fg" cx={geom().cx} cy={geom().cy} rx={geom().rx} ry={geom().ry} />
            </mask>
          </defs>

          <ellipse
            class="a9s-outer"
            mask={`url(#${maskId})`}
            onPointerDown={grab('SHAPE')}
            cx={geom().cx} cy={geom().cy} rx={geom().rx} ry={geom().ry} />

          <ellipse
            class="a9s-inner a9s-shape-handle"
            style={props.computedStyle}
            onPointerDown={grab('SHAPE')}
            cx={geom().cx} cy={geom().cy} rx={geom().rx} ry={geom().ry} />

          <Handle
            class="a9s-edge-handle-top"
            onPointerDown={grab('TOP')}
            x={geom().cx} y={geom().cy - geom().ry}
            scale={props.viewportScale} />

          <Handle
            class="a9s-edge-handle-right"
            onPointerDown={grab('RIGHT')}
            x={geom().cx + geom().rx} y={geom().cy}
            scale={props.viewportScale} />

          <Handle
            class="a9s-edge-handle-bottom"
            onPointerDown={grab('BOTTOM')}
            x={geom().cx} y={geom().cy + geom().ry}
            scale={props.viewportScale} />

          <Handle
            class="a9s-edge-handle-left"
            onPointerDown={grab('LEFT')}
            x={geom().cx - geom().rx} y={geom().cy}
            scale={props.viewportScale} />
        </>
      )}
    </Editor>
  )

}
