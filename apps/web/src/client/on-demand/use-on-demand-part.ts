'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { UNASKED, type OnDemandPart, type PartState } from './on-demand-part';

const unasked = () => UNASKED;

/**
 * Where a part stands, for what draws it (task 276.1) — asked for as soon as it is `wanted`, and again each time it is
 * wanted anew, so a part that could not be fetched the last time it was opened is tried again by opening it.
 */
export function useOnDemandPart<T>({
  part,
  wanted,
}: {
  readonly part: OnDemandPart<T>;
  readonly wanted: boolean;
}): PartState<T> {
  useEffect(() => {
    if (wanted) part.ask();
  }, [part, wanted]);
  return useSyncExternalStore<PartState<T>>(part.subscribe, part.get, unasked);
}
