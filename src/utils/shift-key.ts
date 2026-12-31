import { onSettled } from 'solid-js';

/**
 * For editors: tells if SHIFT was pressed during the latest pointer movement.
 * Unlike key events, this also works if the user was already holding the key
 * when the editor opened.
 */
export const createShiftKey = () => {
  let isPressed = false;

  onSettled(() => {
    const onPointerMove = (evt: PointerEvent) => { isPressed = evt.shiftKey; };

    // Capture: update before the editor handles the event
    window.addEventListener('pointermove', onPointerMove, true);
    return () => window.removeEventListener('pointermove', onPointerMove, true);
  });

  return () => isPressed;
}
