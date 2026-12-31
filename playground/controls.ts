import type { AnyImageAnnotator, DrawingMode } from '@annotorious/core-image';
import {
  Circle,
  CircleDot,
  createIcons,
  LineSquiggle,
  Move,
  Pencil,
  Pentagon,
  RectangleHorizontal,
  Slash,
  Spline
} from 'lucide';

export const element = <T extends HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found)
    throw new Error(`Missing playground element: ${selector}`);
  return found;
};

/** Connects the parts of the toolbar both playgrounds have in common **/
export const setupControls = (annotator: AnyImageAnnotator) => {
  // Replaces all <i data-lucide="..."> placeholders in the page
  createIcons({
    icons: { Circle, CircleDot, LineSquiggle, Move, Pencil, Pentagon, RectangleHorizontal, Slash, Spline }
  });

  const tools = element<HTMLDivElement>('#tools');
  const mode = element<HTMLSelectElement>('#drawing-mode');
  const undo = element<HTMLButtonElement>('#undo');
  const redo = element<HTMLButtonElement>('#redo');
  const annotationTotal = element<HTMLSpanElement>('#annotation-total');
  const selectionTotal = element<HTMLSpanElement>('#selection-total');

  const updateStatus = () => {
    annotationTotal.textContent = `${annotator.store.getAnnotations().length} annotations`;
    selectionTotal.textContent = `${annotator.state.selection.selected.length} selected`;

    undo.disabled = !annotator.canUndo();
    redo.disabled = !annotator.canRedo();
  };

  // Deferred, because the undo stack only moves its pointer after the store has
  // changed. Annotation changes only: draft updates fire on every pointer move.
  annotator.store.observe(() => queueMicrotask(updateStatus), { scope: 'annotations' });
  annotator.state.selection.subscribe(updateStatus);

  const updateTool = () =>
    annotator.setDrawingTool(element<HTMLInputElement>('#tools input:checked').value);

  const updateMode = () =>
    annotator.setDrawingMode(mode.value as DrawingMode);

  tools.addEventListener('change', updateTool);
  mode.addEventListener('change', updateMode);

  undo.addEventListener('click', () => annotator.undo());
  redo.addEventListener('click', () => annotator.redo());

  element<HTMLButtonElement>('#clear').addEventListener('click', () => {
    annotator.cancelDrawing();
    annotator.clearAnnotations();
  });

  // Browsers may restore form state on reload: sync the annotator with the UI
  updateTool();
  updateMode();

  // For poking around in the console
  Object.assign(window, { annotator });
};
