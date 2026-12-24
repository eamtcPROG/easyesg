'use client';

import styles from '../styles/site-map.module.css';
import { SiteMapContent, type SiteMapContentProps } from './site-map-content';

/**
 * A site's map, or what is said where there is none (task 292; `design_spec.md` S-07 as amended 22 Dec 2026): the place
 * either stands in, which is there whatever it holds, because `useSiteMap` watches it to know when the reader comes near.
 */
export function SiteMap({ position, map, point, near, onPlace }: SiteMapContentProps) {
  const { frame } = map;
  return (
    <div ref={frame} className={styles.map}>
      <SiteMapContent position={position} map={map} point={point} near={near} onPlace={onPlace} />
    </div>
  );
}
