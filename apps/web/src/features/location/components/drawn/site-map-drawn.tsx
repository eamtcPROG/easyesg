'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import type { MapFault } from '../../tools/site-standing';
import { LargerMap } from '../larger/larger-map';
import { CardMap } from '../map/card-map';
import type { SiteOnMap } from '../map/site-on-map';
import { StillMap } from '../map/still-map';
import { MEDIA, useMedia } from '../map/use-media';
import type { PinMove } from '../map/use-pin-move';

/**
 * A site's map as it is drawn here (task 315): on its card, or a picture of it on a phone, and the larger one over either
 * once it is asked for.
 *
 * **The one part fetched with the map library** (`use-site-map.ts`), which is why the choice is made here: nothing
 * outside it knows how a map is drawn.
 */
export function SiteMapDrawn({
  extent,
  site,
  town,
  move,
  larger,
  onLarger,
  onClose,
  onFault,
}: {
  readonly extent: MapExtent;
  readonly site: SiteOnMap;
  readonly town: NearbyPoint | null;
  readonly move: PinMove;
  readonly larger: boolean;
  readonly onLarger: () => void;
  readonly onClose: () => void;
  readonly onFault: (fault: MapFault) => void;
}) {
  const compact = useMedia(MEDIA.COMPACT);
  return (
    <>
      {compact ? (
        <StillMap extent={extent} site={site} town={town} onLarger={onLarger} onFault={onFault} />
      ) : (
        <CardMap extent={extent} site={site} town={town} move={move} onLarger={onLarger} onFault={onFault} />
      )}
      {larger ? (
        <LargerMap extent={extent} site={site} town={town} move={move} onClose={onClose} onFault={onFault} />
      ) : null}
    </>
  );
}
