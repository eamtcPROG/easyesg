'use client';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * A reading of the map as it moves (task 292): the library holds the view and React follows it, so what stands over the
 * map is placed by the map's own answer. The reading is a primitive, compared as one.
 */
export function useMapReading<T extends string | number | boolean>(map: MapLibreMap, read: () => T): T {
  const subscribe = useCallback(
    (changed: () => void) => {
      map.on('move', changed);
      map.on('resize', changed);
      return () => {
        map.off('move', changed);
        map.off('resize', changed);
      };
    },
    [map],
  );
  return useSyncExternalStore(subscribe, read, read);
}
