'use client';

import type { MapExtent, NearbyPoint } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Move } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MAP_USE } from '../../tools/map-use';
import type { MapFault } from '../../tools/site-standing';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';
import { MapFrame } from './map-frame';
import type { SiteOnMap } from './site-on-map';
import { StillPin } from './still-pin';
import { useDrawnMap } from './use-drawn-map';

/**
 * A site's map on a phone's card (task 315; `design_spec.md` S-07 as amended 30 Dec 2026): where the site is, and one way
 * to the map its pin is moved on.
 *
 * **It answers no finger**, so a reader scrolling the form scrolls the form. The button's own area covers the picture as
 * well (`.still` in the stylesheet), which is what makes pressing the map the same act and not a second control.
 */
export function StillMap({
  extent,
  site,
  town,
  onLarger,
  onFault,
}: {
  readonly extent: MapExtent;
  readonly site: SiteOnMap;
  readonly town: NearbyPoint | null;
  readonly onLarger: () => void;
  readonly onFault: (fault: MapFault) => void;
}) {
  const t = useTranslations(MAP_MESSAGES);
  const { position, point, near } = site;
  const { canvas, map } = useDrawnMap({ use: MAP_USE.STILL, extent, point, town, near, onPlace: null, onFault });
  return (
    <div className={styles.still}>
      <MapFrame use={MAP_USE.STILL} position={position} canvas={canvas}>
        {map === null ? null : <>{point === null ? null : <StillPin map={map} point={point} />}</>}
      </MapFrame>
      <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onLarger}>
        <Move aria-hidden="true" />
        {point === null ? t('putPin') : t('movePin')}
      </Button>
    </div>
  );
}
