'use client';

import type { MapExtent } from '@easyesg/contracts';
import { useCallback, useMemo, useState, type RefCallback } from 'react';
import { useMapExtent } from '@/client/map/use-map-extent';
import { PART_STANDING, onDemandPart } from '@/client/on-demand/on-demand-part';
import { useOnDemandPart } from '@/client/on-demand/use-on-demand-part';
import type { SitePlace } from '../../../tools/map-view';
import { MAP_FAULT, siteMapStanding, type MapFault, type SiteMapStanding } from '../../../tools/site-standing';
import type { MapCanvas } from './map-canvas';
import { useNearViewport } from './use-near-viewport';

export interface SiteMapState {
  readonly standing: SiteMapStanding;
  /** What the map covers, once it is read. */
  readonly extent: MapExtent | null;
  /** The drawing itself, or `null` until it is fetched and while the reader is nowhere near. */
  readonly Canvas: typeof MapCanvas | null;
  /** Counts the tries, so a new one starts from nothing. */
  readonly attempt: number;
  readonly retrying: boolean;
  /** Where the map stands on the page. */
  readonly frame: RefCallback<HTMLElement>;
  readonly fail: (fault: MapFault) => void;
  readonly again: () => void;
}

/** The map library is fetched with the first map a reader comes near, never with the step (task 276.1's rule). */
const CANVAS = onDemandPart(async () => (await import('./map-canvas')).MapCanvas);

/**
 * A site's map, from its card's side (task 292): what there is to draw it with, and the one answer to whether there is a
 * map at all, which the search and the coordinates field word themselves by as well.
 *
 * **Three things can be missing and one act asks for all of them** — what the map covers, the library, a tile — because
 * the reader is told one thing: the map cannot be loaded.
 */
export function useSiteMap({ place, country }: { readonly place: SitePlace; readonly country: string }): SiteMapState {
  const { extent, failed, reading, readAgain } = useMapExtent();
  const [trial, setTrial] = useState<{ readonly attempt: number; readonly fault: MapFault | null }>({ attempt: 0, fault: null });
  const { near, frame } = useNearViewport();
  const part = useOnDemandPart({ part: CANVAS, wanted: near && extent !== null });
  const standing = siteMapStanding({
    place,
    country,
    extent,
    failed,
    fault: part.standing === PART_STANDING.FAILED ? MAP_FAULT.UNREACHABLE : trial.fault,
  });

  const fail = useCallback((fault: MapFault) => setTrial(({ attempt }) => ({ attempt, fault })), []);
  const again = useCallback(() => {
    setTrial(({ attempt }) => ({ attempt: attempt + 1, fault: null }));
    if (extent === null) readAgain();
    CANVAS.ask();
  }, [extent, readAgain]);

  const Canvas = part.standing === PART_STANDING.HELD && near ? part.part : null;
  const retrying = reading || (part.standing === PART_STANDING.FAILED && part.retrying);
  return useMemo(
    () => ({ standing, extent, Canvas, attempt: trial.attempt, retrying, frame, fail, again }),
    [standing, extent, Canvas, trial.attempt, retrying, frame, fail, again],
  );
}
