import type { MapExtent } from '@easyesg/contracts';
import { describe, expect, it } from 'vitest';
import { inView, keptIn, keptWithin, stepOf } from './pin-move';

const MOLDOVA: MapExtent = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };
const BOX = { width: 600, height: 220 };

/** How the pin is moved by hand (task 292): by arrow keys as by the pointer, and never off the map. */
describe('the pin’s moves', () => {
  it('steps as the arrow points, further with Shift, and leaves every other key alone', () => {
    expect(stepOf({ key: 'ArrowUp', shiftKey: false })).toEqual({ x: 0, y: -5 });
    expect(stepOf({ key: 'ArrowRight', shiftKey: true })).toEqual({ x: 50, y: 0 });
    expect(stepOf({ key: 'ArrowLeft', shiftKey: false })).toEqual({ x: -5, y: 0 });
    expect(stepOf({ key: 'ArrowDown', shiftKey: false })).toEqual({ x: 0, y: 5 });
    expect(stepOf({ key: 'Tab', shiftKey: true })).toBeNull();
  });

  it('keeps a dragged pin in the box', () => {
    expect(keptIn({ at: { x: 640, y: -30 }, box: BOX })).toEqual({ x: 600, y: 0 });
    expect(keptIn({ at: { x: 40, y: 30 }, box: BOX })).toEqual({ x: 40, y: 30 });
  });

  it('keeps a stepped pin in the country', () => {
    expect(keptWithin({ point: { latitude: '49.000000', longitude: '27.900000' }, extent: MOLDOVA })).toEqual({
      latitude: '48.500000',
      longitude: '27.900000',
    });
    const inside = { latitude: '47.761200', longitude: '27.928900' };
    expect(keptWithin({ point: inside, extent: MOLDOVA })).toEqual(inside);
  });

  it('knows a pin at the box’s edge from one the reader sees', () => {
    expect(inView({ at: { x: 300, y: 110 }, box: BOX })).toBe(true);
    expect(inView({ at: { x: 300, y: 214 }, box: BOX })).toBe(false);
    expect(inView({ at: { x: -4, y: 110 }, box: BOX })).toBe(false);
  });
});
