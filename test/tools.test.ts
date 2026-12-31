import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { createImageAnnotator, type ImageAnnotation, type ImageAnnotator } from '@annotorious/image';
import { Tools } from '../src';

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

const line: ImageAnnotation = {
  id: 'line',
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
    anno.setAnnotations([ellipse, line]);

    const plugin = anno.addPlugin(Tools);

    anno.setSelected('ellipse');
    await settle();
    expect(handles()).toBe(4);

    anno.setSelected('line');
    await settle();
    expect(handles()).toBe(2);

    plugin.destroy();
    await settle();
    expect(handles()).toBe(0);
  });
});
