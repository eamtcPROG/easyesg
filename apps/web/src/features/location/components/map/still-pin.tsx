'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { MapPin as PinGlyph } from 'lucide-react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import styles from '../styles/map.module.css';
import { usePinStyle } from './use-pin-style';

/** A site's pin as a picture (task 315), where the map answers nothing: the coordinates field says where it is. */
export function StillPin({ map, point }: { readonly map: MapLibreMap; readonly point: NearbyPoint }) {
  return (
    <span className={styles.pin} style={usePinStyle({ map, point })}>
      <PinGlyph aria-hidden="true" />
    </span>
  );
}
