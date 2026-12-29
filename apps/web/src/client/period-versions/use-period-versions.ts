'use client';

import type { PeriodVersions } from '@easyesg/contracts';
import { useQuery } from '@tanstack/react-query';
import { periodVersionsQueryKey } from './period-versions-query-keys';
import { readPeriodVersions } from './read-period-versions';

export interface PeriodVersionsRead {
  /** `null` until they are read, and where they could not be. */
  readonly versions: PeriodVersions | null;
  readonly failed: boolean;
}

/**
 * The versions a period starting on a day would be pinned to (task 312), asked only while there is a day to ask about.
 *
 * **Kept for the page's life once read**: which version applies from which day changes when an operator registers one, not
 * while a report is being started, and the api decides again when the year is opened. A failure is not retried on its own
 * — the report does not wait on it.
 */
export function usePeriodVersions(startsOn: string | null): PeriodVersionsRead {
  const { data, isError } = useQuery({
    queryKey: periodVersionsQueryKey(startsOn ?? ''),
    queryFn: async () => {
      const versions = await readPeriodVersions({ startsOn: startsOn ?? '' });
      if (versions === null) throw new Error('The versions a start date pins could not be read');
      return versions;
    },
    enabled: startsOn !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
  return { versions: data ?? null, failed: isError };
}
