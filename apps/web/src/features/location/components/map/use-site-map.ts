'use client';

import type { MapExtent } from '@easyesg/contracts';
import { useCallback, useMemo, useReducer, type RefCallback } from 'react';
import { useMapExtent } from '@/client/map/use-map-extent';
import { PART_STANDING, onDemandPart } from '@/client/on-demand/on-demand-part';
import { useOnDemandPart } from '@/client/on-demand/use-on-demand-part';
import { MAP_TRIAL_EVENT, mapTrialReducer, startingTrial } from '../../tools/map-trial';
import type { SitePlace } from '../../tools/map-view';
import { MAP_FAULT, siteMapStanding, type MapFault, type SiteMapStanding } from '../../tools/site-standing';
import type { SiteMapDrawn } from '../drawn/site-map-drawn';
import { useNearViewport } from './use-near-viewport';

export interface SiteMapState {
  readonly standing: SiteMapStanding;
  /** What the map covers, once it is read. */
  readonly extent: MapExtent | null;
  /** The drawing itself, or `null` until it is fetched and while the reader is nowhere near. */
  readonly Drawn: typeof SiteMapDrawn | null;
  /** Counts the tries, so a new one starts from nothing. */
  readonly attempt: number;
  readonly retrying: boolean;
  /** Whether the larger map is open over the page. */
  readonly larger: boolean;
  /** Where the map stands on the page. */
  readonly frame: RefCallback<HTMLElement>;
  readonly fail: (fault: MapFault) => void;
  readonly again: () => void;
  readonly enlarge: () => void;
  readonly close: () => void;
}

/** The map library is fetched with the first map a reader comes near, never with the page (task 276.1's rule). */
const DRAWN = onDemandPart(async () => (await import('../drawn/site-map-drawn')).SiteMapDrawn);

/**
 * A site's map, from its card's side (tasks 292, 315): what there is to draw it with, and the one answer to whether there
 * is a map at all, which the search and the coordinates field word themselves by as well.
 *
 * **Three things can be missing and one act asks for all of them** — what the map covers, the library, a tile — because
 * the reader is told one thing: the map cannot be loaded.
 *
 * **It stays drawn while the larger one is open**, wherever the page under it has gone: turning a phone moves the card,
 * and must not close what the reader is looking at.
 */
export function useSiteMap({ place, country }: { readonly place: SitePlace; readonly country: string }): SiteMapState {
  const { extent, failed, reading, readAgain } = useMapExtent();
  const [trial, dispatch] = useReducer(mapTrialReducer, startingTrial);
  const { near, frame } = useNearViewport();
  const { attempt, larger } = trial;
  const shown = near || larger;
  const part = useOnDemandPart({ part: DRAWN, wanted: shown && extent !== null });
  const standing = siteMapStanding({
    place,
    country,
    extent,
    failed,
    fault: part.standing === PART_STANDING.FAILED ? MAP_FAULT.UNREACHABLE : trial.fault,
  });

  const fail = useCallback((fault: MapFault) => dispatch({ kind: MAP_TRIAL_EVENT.FAILED, fault }), []);
  const again = useCallback(() => {
    dispatch({ kind: MAP_TRIAL_EVENT.TRIED_AGAIN });
    if (extent === null) readAgain();
    DRAWN.ask();
  }, [extent, readAgain]);
  const enlarge = useCallback(() => dispatch({ kind: MAP_TRIAL_EVENT.ENLARGED }), []);
  const close = useCallback(() => dispatch({ kind: MAP_TRIAL_EVENT.CLOSED }), []);

  const Drawn = part.standing === PART_STANDING.HELD && shown ? part.part : null;
  const retrying = reading || (part.standing === PART_STANDING.FAILED && part.retrying);
  return useMemo(
    () => ({ standing, extent, Drawn, attempt, retrying, larger, frame, fail, again, enlarge, close }),
    [standing, extent, Drawn, attempt, retrying, larger, frame, fail, again, enlarge, close],
  );
}
