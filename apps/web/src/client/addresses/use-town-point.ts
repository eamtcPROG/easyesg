'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { searchFolded } from '@easyesg/i18n';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { sameTown } from '@/features/location/tools/address-words';
import { MAPPED_COUNTRY } from '@/features/location/tools/site-standing';
import { townQueryKey } from './address-query-keys';
import { searchAddresses } from './search-addresses';

/** How long a name stands still before it is taken to be written. */
const WRITTEN_MS = 400;

/**
 * Where a site's town is (task 315), for a map with no pin to open on it rather than on the whole country — asked of the
 * address search, whose data the map is drawn from.
 *
 * **A guess that costs nothing when it is wrong or missing**: the map opens a little further off, and nothing is said. So
 * a search that cannot be reached is not tried again, and only a town of that very name counts — not a street in it, nor
 * a namesake in the country the map does not cover.
 */
export function useTownPoint({ town, wanted }: { readonly town: string; readonly wanted: boolean }): NearbyPoint | null {
  const typed = town.trim();
  const [written, setWritten] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setWritten(typed), WRITTEN_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const { data } = useQuery({
    queryKey: townQueryKey(searchFolded({ text: written, locale: 'ro' })),
    queryFn: async (): Promise<NearbyPoint | null> => {
      const matches = (await searchAddresses({ query: written, near: null })) ?? [];
      const found = matches.find(
        ({ street, settlement, countryCode }) =>
          street === null && countryCode === MAPPED_COUNTRY && sameTown({ held: written, found: settlement }),
      );
      return found === undefined ? null : { latitude: found.latitude, longitude: found.longitude };
    },
    // A name still being written, or just erased, is not asked for.
    enabled: wanted && written !== '' && written === typed,
    staleTime: Infinity,
    retry: false,
  });
  return data ?? null;
}
