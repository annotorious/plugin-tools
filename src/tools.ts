import type { MountedPlugin } from '@annotorious/core';
import type { AnyImageAnnotator } from '@annotorious/core-image';
import { EllipseEditor, EllipseTool } from './ellipse';
import { FreehandEditor, FreehandTool, isFreehand } from './freehand';
import { isLine, LineEditor, LineTool } from './line';
import { PathEditor, PathTool } from './path';

import './tools.css';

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

    // Lines and freehand drawings are polylines, too. The latest match wins:
    // register their editors after the path editor!
    anno.registerDrawingTool('line', LineTool),
    anno.registerShapeEditor(isLine, LineEditor),

    anno.registerDrawingTool('freehand', FreehandTool, { drawingMode: 'drag' }),
    anno.registerShapeEditor(isFreehand, FreehandEditor)
  ];

  return {
    destroy: () => unregister.forEach(fn => fn())
  };
}
