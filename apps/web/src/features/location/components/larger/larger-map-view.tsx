'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { formatCoordinates } from '@/lib/coordinates';
import { MAP_USE } from '../../tools/map-use';
import { pointFromMap } from '../../tools/map-view';
import type { MapFault } from '../../tools/site-standing';
import { MapFrame } from '../map/map-frame';
import { MapLine } from '../map/map-line';
import { MapPin } from '../map/map-pin';
import { MapZoom } from '../map/map-zoom';
import type { SiteOnMap } from '../map/site-on-map';
import { useDrawnMap } from '../map/use-drawn-map';
import { usePinFocus } from '../map/use-pin-focus';
import type { PinMove } from '../map/use-pin-move';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';
import { BackToPin } from './back-to-pin';

export interface LargerMapViewProps {
  readonly extent: MapExtent;
  readonly site: SiteOnMap;
  readonly town: NearbyPoint | null;
  readonly move: PinMove;
  readonly onClose: () => void;
  readonly onFault: (fault: MapFault) => void;
}

/**
 * What the larger map's dialogue holds (task 315): the map edge to edge and the foot beneath it. A component of its own
 * because the dialogue draws what it holds after it opens, and the map needs its place on the page to be there first.
 */
export function LargerMapView({ extent, site, town, move, onClose, onFault }: LargerMapViewProps) {
  const t = useTranslations(MAP_MESSAGES);
  const { position, point, near } = site;
  const { canvas, map, place } = useDrawnMap({ use: MAP_USE.LARGER, extent, point, town, near, onPlace: move.place, onFault });
  const { hold, give } = usePinFocus();

  return (
    <>
      <MapFrame use={MAP_USE.LARGER} position={position} canvas={canvas}>
        {map === null ? null : (
          <>
            {point === null ? null : (
              <MapPin ref={hold} map={map} extent={extent} position={position} point={point} onPlace={place} />
            )}
            <div className={styles.tools}>
              <MapZoom map={map} point={point} />
              {point === null ? null : <BackToPin map={map} point={point} />}
            </div>
          </>
        )}
      </MapFrame>
      <div className={styles.foot}>
        <MapLine
          point={point}
          moved={move.moved}
          onMiddle={
            map === null
              ? null
              : () => {
                  give();
                  place(pointFromMap(map.getCenter()));
                }
          }
          onUndo={() => {
            move.undo();
            give();
          }}
        />
        {point === null ? null : <p className={styles.coordinates}>{formatCoordinates(point)}</p>}
        <Button type="button" onClick={onClose}>
          {t('done')}
        </Button>
      </div>
    </>
  );
}
