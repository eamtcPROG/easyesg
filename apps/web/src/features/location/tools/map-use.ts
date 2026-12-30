import type { MapOptions } from 'maplibre-gl';

/** Where a site's map is drawn (task 315), which decides what it answers to. */
export const MAP_USE = {
  /** In a page that scrolls. */
  CARD: 'card',
  /** On its own, with nothing behind it to scroll. */
  LARGER: 'larger',
  /** On a phone's card: a picture of the place, a finger on it being the page's. */
  STILL: 'still',
} as const;

export type MapUse = (typeof MAP_USE)[keyof typeof MAP_USE];

/**
 * What moves the map, by where it is drawn (`architecture.md` §12.5.6's task-315 row (3)).
 *
 * **`cooperativeGestures` is what leaves a page its scroll**: with it on, the library answers the wheel only while Ctrl
 * or ⌘ is held and a finger only beside another, and says so over the map when either is tried alone. The arrow keys are
 * the pin's everywhere, and a map that turned or tilted would be one more thing to put right.
 */
export function gesturesOf(use: MapUse): Partial<MapOptions> {
  if (use === MAP_USE.STILL) return { interactive: false };
  return {
    scrollZoom: true,
    doubleClickZoom: true,
    keyboard: false,
    boxZoom: false,
    dragRotate: false,
    touchPitch: false,
    cooperativeGestures: use === MAP_USE.CARD,
  };
}
