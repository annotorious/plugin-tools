import type { MountedPlugin } from '@annotorious/core';
import type { AnyImageAnnotator } from '@annotorious/core-image';
import { EllipseEditor, EllipseTool } from './ellipse';
import { FreehandTool } from './freehand';
import { isLine, LineEditor, LineTool } from './line';
import { PathEditor, PathTool } from './path';

/**
 * Adds the `ellipse`, `line`, `path` and `freehand` drawing tools, and editors
 * for the shapes they create.
 */
export const Tools = (anno: AnyImageAnnotator): MountedPlugin => {
  const unregister = [
    anno.registerDrawingTool('ellipse', EllipseTool),
    anno.registerShapeEditor('ELLIPSE', EllipseEditor),

    anno.registerDrawingTool('path', PathTool),
    anno.registerShapeEditor('POLYLINE', PathEditor),

    // Lines are polylines, too. The latest match wins: register after the path editor!
    anno.registerDrawingTool('line', LineTool),
    anno.registerShapeEditor(isLine, LineEditor),

    // Creates polylines, too
    anno.registerDrawingTool('freehand', FreehandTool, { drawingMode: 'drag' })
  ];

  return {
    destroy: () => unregister.forEach(fn => fn())
  };
}
