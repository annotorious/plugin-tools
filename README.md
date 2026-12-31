# Annotorious Tools Plugin

An Annotorious plugin that adds additional drawing tools.

<img src="screenshot.jpg" style="width:540px" alt="A screenshot of the Annotorious Tools plugin, showing ellipse and path annotations." />

> **Note:** This version requires Annotorious 4, which is currently available as a preview.
> For Annotorious 3, use version `1.6.0` of this plugin.

The plugin works with `@annotorious/image` and `@annotorious/openseadragon`.

## Installation

```sh
npm install @annotorious/plugin-tools
```

## Tools

### 1. Ellipse

Draw ellipses or circles.

- Hold `SHIFT` – Constrain aspect ratio to circle
- Hold `CTRL` – Draw from the center outward

### 2. Line

Draw a straight line between two points.

- Hold `SHIFT` – Snap to horizontal, vertical or 45° diagonal, while drawing or moving an end point

Drag the line to move it, or drag one of its end points. A line always stays a line: if you want to add points or curves later, use the [path](#3-path) tool instead.

### 3. Path

Create polylines made of straight or curved segments.

**Drawing:**

- Click (or click and drag if `drawingMode` is set to `drag`) to start.
- Click to add more points.
- Hold `SHIFT` to snap to horizontal, vertical or 45° diagonal.
- **Open path:** Double-click to finish.
- **Closed shape:** Click back on the first point.

**Editing:**

- **Add points:** Drag the handle that appears between two points.
- **Delete points:** Press `Del` or `Backspace` while points are selected to remove those points from the path.
- **Toggle corner/curve:** Click a point to switch between corner and smooth curve (handles will appear when a single point is selected).
- **Adjust curvature:** Drag the handles to refine the shape.
- **Sharp corner between curves:** Hold `Alt` while dragging a handle to move it independently.
- **Re-link handles:** Double-click the point to snap handles back together.
- **Select multiple points:** Hold `Ctrl`, `Shift` (or `Command` on Mac) while clicking a point to add it to the selection.

### 4. Freehand

Press, draw, and release. The result is always an open path, even if you end where you started.

Freehand always draws by dragging, even if `drawingMode` is set to `click`. The stroke is smoothed slightly, by up to one screen pixel. Zoom in to draw finer details.

**Editing:**

- **Move:** Drag the stroke.
- **Resize:** Drag one of the corners. Hold `SHIFT` to keep the proportions.

## Usage

### Image Annotator

```ts
import { createImageAnnotator } from '@annotorious/image';
import { Tools } from '@annotorious/plugin-tools';

import '@annotorious/image/style.css';
import '@annotorious/plugin-tools/style.css';

const anno = createImageAnnotator('sample-image', {
  /** Annotorious init options **/
});

anno.addPlugin(Tools);

// Includes 'ellipse', 'line', 'path' and 'freehand'
console.log(anno.listDrawingTools());

anno.setDrawingTool('path');
```

### OpenSeadragon Annotator

```ts
import OpenSeadragon from 'openseadragon';
import { createOpenSeadragonAnnotator } from '@annotorious/openseadragon';
import { Tools } from '@annotorious/plugin-tools';

import '@annotorious/openseadragon/style.css';
import '@annotorious/plugin-tools/style.css';

const viewer = OpenSeadragon({
  /** OpenSeadragon init options **/
});

const anno = createOpenSeadragonAnnotator(viewer, {
  /** Annotorious init options **/
});

anno.addPlugin(Tools);

anno.setDrawingTool('path');
```

### Removing the plugin

The plugin is destroyed along with the annotator. To remove the tools and editors earlier, call `destroy()`:

```ts
const tools = anno.addPlugin(Tools);

tools.destroy();
```

## Migrating from 1.x

- Replace `mountPlugin(anno)` with `anno.addPlugin(Tools)`. The tools are now added to this annotator only. If you have more than one annotator on the page, add the plugin to each.
- Import the stylesheet from `@annotorious/plugin-tools/style.css`.
- The `line` tool now creates a `POLYLINE` shape with two points, because Annotorious 4 no longer has a `LINE` shape. The field `editAs: 'line'` on the shape tells the plugin to use the line editor. Without it, the shape is edited as a path.
- With the W3C format, lines are exported as `<path>` instead of `<line>`, and `editAs` is lost. Existing `<line>` selectors can still be loaded. In both cases, lines are edited as paths after loading.
- If you stored annotations in Annotorious' own format, convert `LINE` shapes to `POLYLINE`:

  ```ts
  const convertLine = ({ geometry: { points, bounds } }) => ({
    type: 'POLYLINE',
    editAs: 'line',
    geometry: {
      points: points.map(point => ({ type: 'CORNER', point })),
      bounds
    }
  });
  ```

- The package is ESM-only. There is no UMD build anymore.
