'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { useTownPoint } from '@/client/addresses/use-town-point';
import { SiteMapContent } from './site-map-content';
import type { SiteOnMap } from './site-on-map';
import { usePinMove } from './use-pin-move';
import type { SiteMapState } from './use-site-map';

/**
 * A site's map, or what is said where there is none (tasks 292, 315; `design_spec.md` S-07 as amended 30 Dec 2026): the
 * place either stands in, which is there whatever it holds, because `useSiteMap` watches it to know when the reader comes
 * near.
 *
 * The last move of the pin is kept here, above the drawing, so it can still be undone after the map has been taken down
 * and drawn again, or in the larger one.
 */
export function SiteMap({
  map,
  site,
  town,
  onPlace,
}: {
  readonly map: SiteMapState;
  readonly site: SiteOnMap;
  /** The town its address names, or `''`. */
  readonly town: string;
  readonly onPlace: (point: NearbyPoint) => void;
}) {
  const { frame, Drawn } = map;
  const { point } = site;
  const move = usePinMove({ point, onPlace });
  const townPoint = useTownPoint({ town, wanted: Drawn !== null && point === null });
  return (
    <div ref={frame}>
      <SiteMapContent map={map} site={site} town={townPoint} move={move} />
    </div>
  );
}
