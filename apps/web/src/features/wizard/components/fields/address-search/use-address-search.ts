'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { searchAddresses } from '@/client/addresses/search-addresses';
import {
  ADDRESS_SEARCH_EVENT,
  addressSearchReducer,
  asksFor,
  initialAddressSearch,
  type AddressSearchState,
} from '../../../tools/address-search-state';

export interface AddressSearch {
  readonly state: AddressSearchState;
  /** The box holds this now; a search for it leaves once the typing pauses. */
  readonly type: (query: string) => void;
  /** The match at `position` was chosen, and `text` is what the box says for it. */
  readonly choose: (chosen: { readonly position: number; readonly text: string }) => void;
  /** The store's answer arrived, for a box that is a field. */
  readonly serve: (text: string) => void;
}

/** Short enough that the list feels attached to the typing, long enough that a word costs one request. */
const DEBOUNCE_MS = 250;

/**
 * The address search as a box drives it (task 292): what is typed, asked once the typing pauses, and answered into the
 * one value `tools/address-search-state.ts` keeps — whose numbers let only the latest search's answer in.
 *
 * `near` is asked **when a search leaves**, not followed: where the company's other sites are matters to the request and
 * to nothing on screen.
 */
export function useAddressSearch(input: {
  readonly initial: string;
  readonly near: () => NearbyPoint | null;
}): AddressSearch {
  const [state, dispatch] = useReducer(addressSearchReducer, input.initial, initialAddressSearch);
  // Refs, not state: neither is drawn.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const asked = useRef(0);
  const near = useRef(input.near);
  useEffect(() => {
    near.current = input.near;
  });

  const settle = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  // A search still waiting to leave when the box unmounts has nobody to answer.
  useEffect(() => settle, [settle]);

  const type = useCallback(
    (query: string) => {
      settle();
      asked.current += 1;
      const number = asked.current;
      dispatch({ kind: ADDRESS_SEARCH_EVENT.TYPED, query, asked: number });
      const words = asksFor(query);
      if (words === null) return;
      timer.current = setTimeout(() => {
        void searchAddresses({ query: words, near: near.current() }).then((matches) =>
          dispatch({ kind: ADDRESS_SEARCH_EVENT.ANSWERED, asked: number, matches }),
        );
      }, DEBOUNCE_MS);
    },
    [settle],
  );

  const choose = useCallback(
    (chosen: { readonly position: number; readonly text: string }) => {
      // The box was given the option's label a moment ago, which asked for a search nobody typed.
      settle();
      asked.current += 1;
      dispatch({ kind: ADDRESS_SEARCH_EVENT.CHOSEN, ...chosen, asked: asked.current });
    },
    [settle],
  );

  const serve = useCallback((text: string) => dispatch({ kind: ADDRESS_SEARCH_EVENT.SERVED, text }), []);

  return useMemo(() => ({ state, type, choose, serve }), [state, type, choose, serve]);
}
