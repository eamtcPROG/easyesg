'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Maximize2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MAP_USE } from '../../tools/map-use';
import { pointFromMap } from '../../tools/map-view';
import type { MapFault } from '../../tools/site-standing';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';
import { MapFrame } from './map-frame';
import { MapLine } from './map-line';
import { MapPin } from './map-pin';
import { MapZoom } from './map-zoom';
import type { SiteOnMap } from './site-on-map';
import { useDrawnMap } from './use-drawn-map';
import { usePinFocus } from './use-pin-focus';
import type { PinMove } from './use-pin-move';

/** A site's map on its card (tasks 292, 315): drawn, with its pin, its buttons and the line beneath it. */
export function CardMap({
  extent,
  site,
  town,
  move,
  onLarger,
  onFault,
}: {
  readonly extent: MapExtent;
  readonly site: SiteOnMap;
  readonly town: NearbyPoint | null;
  readonly move: PinMove;
  readonly onLarger: () => void;
  readonly onFault: (fault: MapFault) => void;
}) {
  const t = useTranslations(MAP_MESSAGES);
  const { position, point, near } = site;
  const { canvas, map, place } = useDrawnMap({ use: MAP_USE.CARD, extent, point, town, near, onPlace: move.place, onFault });
  const { hold, give } = usePinFocus();

  return (
    <div className={styles.card}>
      <MapFrame use={MAP_USE.CARD} position={position} canvas={canvas}>
        {map === null ? null : (
          <>
            {point === null ? null : (
              <MapPin ref={hold} map={map} extent={extent} position={position} point={point} onPlace={place} />
            )}
            <div className={styles.tools}>
              <MapZoom map={map} point={point} />
            </div>
            <div className={styles.larger}>
              <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onLarger}>
                <Maximize2 aria-hidden="true" />
                {t('larger')}
              </Button>
            </div>
          </>
        )}
      </MapFrame>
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
    </div>
  );
}
