import type { MountedPlugin } from '@annotorious/core';
import type { AnyImageAnnotator } from '@annotorious/core-image';
import { EllipseEditor, EllipseTool } from './ellipse';
import { FreehandTool } from './freehand';
import { LineTool } from './line';
import { PathEditor, PathTool } from './path';

/**
 * Adds the `ellipse`, `line`, `path` and `freehand` drawing tools, and editors
 * for the shapes they create.
 */
export const Tools = (anno: AnyImageAnnotator): MountedPlugin => {
  const unregister = [
    anno.registerDrawingTool('ellipse', EllipseTool),
    anno.registerShapeEditor('ELLIPSE', EllipseEditor),

    // Lines are polylines with two points, and share the editor with paths
    anno.registerDrawingTool('line', LineTool),
    anno.registerDrawingTool('path', PathTool),
    anno.registerShapeEditor('POLYLINE', PathEditor),

    // Creates polylines, or polygons, which have a built-in editor
    anno.registerDrawingTool('freehand', FreehandTool, { drawingMode: 'drag' })
  ];

  return {
    destroy: () => unregister.forEach(fn => fn())
  };
}
