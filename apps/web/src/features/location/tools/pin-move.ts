import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { onMap, pointFromMap } from './map-view';

/** The pin moved by hand (task 292), as arithmetic on the map's box: pixels from its top left. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly width: number;
  readonly height: number;
}

/** About a doorway at the closest view, and about a building with Shift. */
const STEP = 5;
const LONG_STEP = 50;

const DIRECTION: Readonly<Record<string, Place>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** How far a key moves the pin, or `null` for a key that is not the pin's. */
export function stepOf(key: { readonly key: string; readonly shiftKey: boolean }): Place | null {
  const direction = DIRECTION[key.key];
  if (direction === undefined) return null;
  const length = key.shiftKey ? LONG_STEP : STEP;
  // `+ 0` so a still axis is 0, never the -0 a negative length would leave.
  return { x: direction.x * length + 0, y: direction.y * length + 0 };
}

const between = ({ value, low, high }: { readonly value: number; readonly low: number; readonly high: number }): number =>
  Math.min(Math.max(value, low), high);

/** The nearest place in the box: a pointer dragged past the edge leaves the pin on it. */
export const keptIn = ({ at, box }: { readonly at: Place; readonly box: Box }): Place => ({
  x: between({ value: at.x, low: 0, high: box.width }),
  y: between({ value: at.y, low: 0, high: box.height }),
});

/** The nearest place in what the map covers. */
export function keptWithin({ point, extent }: { readonly point: NearbyPoint; readonly extent: MapExtent }): NearbyPoint {
  const { longitude, latitude } = onMap(point);
  return pointFromMap({
    lng: between({ value: longitude, low: extent.west, high: extent.east }),
    lat: between({ value: latitude, low: extent.south, high: extent.north }),
  });
}

/** Nearer the edge than this, the pin is half off the box or about to be. */
const MARGIN = 12;

export const inView = ({ at, box }: { readonly at: Place; readonly box: Box }): boolean =>
  at.x >= MARGIN && at.y >= MARGIN && at.x <= box.width - MARGIN && at.y <= box.height - MARGIN;
