import { createSignal, Show } from 'solid-js';
import { isTouch } from '@annotorious/core-image';

interface BezierHandleProps {

  corner: [number, number];

  controlPoint: [number, number];

  scale: number;

  onPointerDown(evt: PointerEvent): void;

}

export const BezierHandle = (props: BezierHandleProps) => {
  const [touched, setTouched] = createSignal(false);

  const handleRadius = () => 4 / props.scale;

  const onPointerDown = (evt: PointerEvent) => {
    if (evt.pointerType === 'touch')
      setTouched(true);

    props.onPointerDown(evt);
  }

  const onRelease = () => setTouched(false);

  return (
    <g class="a9s-bezier-handle">
      <line
        class="a9s-tangent-line a9s-outer"
        x1={props.corner[0]} y1={props.corner[1]}
        x2={props.controlPoint[0]} y2={props.controlPoint[1]} />

      <line
        class="a9s-tangent-line a9s-inner"
        x1={props.corner[0]} y1={props.corner[1]}
        x2={props.controlPoint[0]} y2={props.controlPoint[1]} />

      <Show
        when={isTouch}
        fallback={
          <circle
            class="a9s-tangent-handle"
            cx={props.controlPoint[0]}
            cy={props.controlPoint[1]}
            r={handleRadius()}
            onPointerDown={onPointerDown} />
        }>
        <circle
          class={['a9s-tangent-handle-buffer', { touched: touched() }]}
          cx={props.controlPoint[0]}
          cy={props.controlPoint[1]}
          r={3 * handleRadius()}
          onPointerDown={onPointerDown}
          onPointerUp={onRelease}
          onPointerCancel={onRelease} />

        <circle
          class="a9s-tangent-handle touch"
          cx={props.controlPoint[0]}
          cy={props.controlPoint[1]}
          r={handleRadius()} />
      </Show>
    </g>
  )

}
