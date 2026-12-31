import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { createImageAnnotator, type ImageAnnotation, type ImageAnnotator } from '@annotorious/image';
import { Tools } from '../src';
import { toFreehand } from '../src/freehand';
import { toLine } from '../src/line';

const BUILT_IN = ['point', 'polygon', 'rectangle'];

const ellipse: ImageAnnotation = {
  id: 'ellipse',
  bodies: [],
  target: {
    selector: {
      type: 'ELLIPSE',
      geometry: { cx: 50, cy: 50, rx: 20, ry: 10, bounds: { minX: 30, minY: 40, maxX: 70, maxY: 60 } }
    }
  }
};

const path: ImageAnnotation = {
  id: 'path',
  bodies: [],
  target: {
    selector: {
      type: 'POLYLINE',
      geometry: {
        points: [{ type: 'CORNER', point: [0, 0] }, { type: 'CORNER', point: [100, 0] }],
        bounds: { minX: 0, minY: 0, maxX: 100, maxY: 0 }
      }
    }
  }
};

const line: ImageAnnotation = {
  id: 'line',
  bodies: [],
  target: { selector: toLine([0, 0], [100, 0]) }
};

const freehand: ImageAnnotation = {
  id: 'freehand',
  bodies: [],
  target: { selector: toFreehand([[0, 0], [10, 20], [20, 10], [30, 30], [40, 0], [50, 10]]) }
};

describe('Tools plugin', () => {
  let anno: ImageAnnotator;

  // Note that jsdom counts as a touch device. Touch handles have a buffer, too.
  const handles = () => anno.element.querySelectorAll('.a9s-editor .a9s-handle-buffer').length;

  const settle = async () => {
    await new Promise(resolve => setTimeout(resolve));
    flush();
  }

  beforeEach(() => {
    const img = document.createElement('img');
    document.body.append(img);
    anno = createImageAnnotator(img);
  });

  afterEach(() => {
    anno.destroy();
    document.body.replaceChildren();
  });

  it('registers the tools, and removes them on destroy', () => {
    const plugin = anno.addPlugin(Tools);
    expect(anno.listDrawingTools().sort()).toEqual([...BUILT_IN, 'ellipse', 'line', 'path', 'freehand'].sort());

    anno.setDrawingTool('path');
    plugin.destroy();

    expect(anno.listDrawingTools().sort()).toEqual(BUILT_IN);
    expect(anno.getDrawingTool()).toBe('rectangle');
  });

  it('provides editors for ellipses and polylines, and removes them on destroy', async () => {
    anno.setAnnotations([ellipse, path]);

    const plugin = anno.addPlugin(Tools);

    anno.setSelected('ellipse');
    await settle();
    expect(handles()).toBe(4);

    anno.setSelected('path');
    await settle();
    expect(handles()).toBe(2);

    plugin.destroy();
    await settle();
    expect(handles()).toBe(0);
  });

  it('uses the line editor for lines only, not for paths with two points', async () => {
    const isLineEditor = () => anno.element.querySelector('.a9s-editor line.a9s-stroke-buffer') !== null;

    anno.addPlugin(Tools);
    anno.setAnnotations([path, line]);

    anno.setSelected('path');
    await settle();
    expect(handles()).toBe(2);
    expect(isLineEditor()).toBe(false);

    anno.setSelected('line');
    await settle();
    expect(handles()).toBe(2);
    expect(isLineEditor()).toBe(true);
  });

  it('uses the freehand editor for freehand drawings', async () => {
    anno.addPlugin(Tools);
    anno.setAnnotations([freehand]);

    // Four corners, no matter how many points
    anno.setSelected('freehand');
    await settle();
    expect(handles()).toBe(4);
    expect(anno.element.querySelector('.a9s-editor .a9s-freehand-box-fg')).not.toBeNull();
  });
});
