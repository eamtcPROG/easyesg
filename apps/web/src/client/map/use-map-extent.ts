'use client';

import type { MapExtent } from '@easyesg/contracts';
import { useQuery } from '@tanstack/react-query';
import { MAP_EXTENT_QUERY_KEY } from './map-query-keys';
import { readMapExtent } from './read-map-extent';

export interface MapExtentRead {
  /** `null` until it is read, and where it could not be. */
  readonly extent: MapExtent | null;
  readonly failed: boolean;
  readonly reading: boolean;
  readonly readAgain: () => void;
}

/**
 * What the map covers, read once for the page and kept (task 292): the file changes with a release, not while a report
 * is being filled. A read that failed is asked again by the reader, never by a timer.
 */
export function useMapExtent(): MapExtentRead {
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: MAP_EXTENT_QUERY_KEY,
    queryFn: async () => {
      const extent = await readMapExtent();
      if (extent === null) throw new Error('What the map covers could not be read');
      return extent;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
  return { extent: data ?? null, failed: isError, reading: isFetching, readAgain: () => void refetch() };
}
