import { createImageAnnotator, W3CImageFormat } from '@annotorious/image';
import { Tools } from '../src';
import { element, setupControls } from './controls';

import '@annotorious/image/style.css';

const annotator = createImageAnnotator(element<HTMLImageElement>('#image'), {
  adapter: W3CImageFormat('sample-image')
});

annotator.addPlugin(Tools);

setupControls(annotator);

annotator.loadAnnotations('./annotations.json');

annotator.on('createAnnotation', annotation => console.log('created', annotation));
annotator.on('updateAnnotation', (annotation, previous) => console.log('updated', previous, 'with', annotation));
annotator.on('deleteAnnotation', annotation => console.log('deleted', annotation));
