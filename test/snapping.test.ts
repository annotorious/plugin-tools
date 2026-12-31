import { describe, expect, it } from 'vitest';
import { snapTo45Degrees } from '../src/utils';

describe('snapTo45Degrees', () => {
  it.each<[string, [number, number], [number, number]]>([
    ['right', [150, 110], [150, 100]],
    ['left', [50, 90], [50, 100]],
    ['down', [110, 150], [100, 150]],
    ['up', [90, 50], [100, 50]],
    ['down right', [150, 140], [145, 145]],
    ['down left', [50, 140], [55, 145]],
    ['up right', [140, 50], [145, 55]],
    ['up left', [60, 50], [55, 55]],
    ['nowhere', [100, 100], [100, 100]]
  ])('snaps %s', (_, point, expected) => {
    expect(snapTo45Degrees([100, 100], point)).toEqual(expected);
  });
});
