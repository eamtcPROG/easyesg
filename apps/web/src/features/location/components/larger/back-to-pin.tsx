'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { LocateFixed } from 'lucide-react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useTranslations } from 'next-intl';
import { onMap } from '../../tools/map-view';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';

/** Near enough to tell the pin's building from the next, for a reader who left it from further off. */
const NEAR_ENOUGH = 16;

/** The way back to the pin (task 315), for a map large enough to lose it on. A reader already nearer stays as near. */
export function BackToPin({ map, point }: { readonly map: MapLibreMap; readonly point: NearbyPoint }) {
  const t = useTranslations(MAP_MESSAGES);
  const back = () => {
    const { longitude, latitude } = onMap(point);
    map.jumpTo({ center: [longitude, latitude], zoom: Math.max(map.getZoom(), NEAR_ENOUGH) });
  };
  return (
    <div className={styles.group}>
      <button type="button" aria-label={t('backToPin')} title={t('backToPin')} onClick={back}>
        <LocateFixed aria-hidden="true" />
      </button>
    </div>
  );
}
