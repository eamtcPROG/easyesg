'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { CSSProperties } from 'react';
import { onMap } from '../../tools/map-view';
import { useMapReading } from './use-map-reading';

/** Where a pin stands over the map as it is drawn now, for the pin a reader moves and the still one alike (task 315). */
export function usePinStyle({ map, point }: { readonly map: MapLibreMap; readonly point: NearbyPoint }): CSSProperties {
  // Two numbers as one string, which a reading of the map is compared by.
  const [left, top] = useMapReading(map, () => {
    const { longitude, latitude } = onMap(point);
    const { x, y } = map.project([longitude, latitude]);
    return `${x} ${y}`;
  }).split(' ');
  return { '--pin-x': `${left}px`, '--pin-y': `${top}px` } as CSSProperties;
}
