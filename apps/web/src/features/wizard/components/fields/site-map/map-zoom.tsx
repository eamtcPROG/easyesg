'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { Minus, Plus } from 'lucide-react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useTranslations } from 'next-intl';
import { onMap } from '../../../tools/map-view';
import { inView } from '../../../tools/pin-move';
import { SITE_MESSAGES } from '../shared/step-messages';
import styles from '../styles/site-map.module.css';
import { boxOf } from './map-box';
import { useMapReading } from './use-map-reading';

/**
 * Nearer and further (task 292) — around the pin while it is on screen, so a building stays where the reader is looking.
 *
 * **At its limit a button stays focusable and says so** (`aria-disabled`): disabled outright, the press that reached the
 * limit would drop the reader's focus out of the map.
 */
export function MapZoom({ map, point }: { readonly map: MapLibreMap; readonly point: NearbyPoint | null }) {
  const t = useTranslations(`${SITE_MESSAGES}.map`);
  const nearest = useMapReading(map, () => map.getZoom() >= map.getMaxZoom());
  const furthest = useMapReading(map, () => map.getZoom() <= map.getMinZoom());

  const zoomBy = (levels: number) => {
    const zoom = Math.min(Math.max(map.getZoom() + levels, map.getMinZoom()), map.getMaxZoom());
    if (zoom === map.getZoom()) return;
    const pin = point === null ? null : onMap(point);
    const around: [number, number] | null = pin === null ? null : [pin.longitude, pin.latitude];
    const seen = around !== null && inView({ at: map.project(around), box: boxOf(map) });
    map.easeTo(seen ? { zoom, around } : { zoom });
  };

  return (
    <div className={styles.zoom}>
      <button type="button" aria-label={t('zoomIn')} aria-disabled={nearest} onClick={() => zoomBy(1)}>
        <Plus aria-hidden="true" />
      </button>
      <button type="button" aria-label={t('zoomOut')} aria-disabled={furthest} onClick={() => zoomBy(-1)}>
        <Minus aria-hidden="true" />
      </button>
    </div>
  );
}
