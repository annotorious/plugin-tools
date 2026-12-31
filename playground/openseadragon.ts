import OpenSeadragon from 'openseadragon';
import { createOpenSeadragonAnnotator } from '@annotorious/openseadragon';
import { Tools } from '../src';
import { element, setupControls } from './controls';

import '@annotorious/openseadragon/style.css';

// Balliol College MS 238A
const IMAGE = 'https://iiif.bodleian.ox.ac.uk/iiif/image/79bf8325-22fa-4696-afe5-7d827d84f393/info.json';

const viewer = OpenSeadragon({
  element: element<HTMLDivElement>('#viewer'),
  tileSources: IMAGE,
  crossOriginPolicy: 'Anonymous',
  showNavigationControl: false,
  gestureSettingsMouse: { clickToZoom: false },
  gestureSettingsTouch: { pinchRotate: true },
  minZoomLevel: 0.1,
  maxZoomLevel: 100,
  drawer: 'canvas'
});

const annotator = createOpenSeadragonAnnotator(viewer, {
  drawingEnabled: false
});

annotator.addPlugin(Tools);

setupControls(annotator);

/** Move / Draw toggle **/

const moveOrDraw = element<HTMLButtonElement>('#move-or-draw');
const modeLabel = element<HTMLSpanElement>('#mode-label');

moveOrDraw.addEventListener('click', () => {
  const enabled = !annotator.isDrawingEnabled();
  annotator.setDrawingEnabled(enabled);
  moveOrDraw.dataset.mode = enabled ? 'draw' : 'move';
  modeLabel.textContent = enabled ? 'Draw' : 'Move';
});
