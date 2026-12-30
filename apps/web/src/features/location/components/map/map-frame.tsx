'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode, Ref } from 'react';
import type { MapUse } from '../../tools/map-use';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';

const COPYRIGHT = 'https://www.openstreetmap.org/copyright';

/**
 * The place a site's map stands in (tasks 292, 315) — one height for each use whether or not the map has arrived, so
 * nothing the reader is typing beneath it moves.
 *
 * **The map is a picture to assistive technology**, silent: the pin's name and the coordinates field say where the site is.
 */
export function MapFrame({
  use,
  position,
  canvas,
  children,
}: {
  readonly use: MapUse;
  readonly position: number;
  /** Where the library draws, once there is one to draw with. */
  readonly canvas?: Ref<HTMLDivElement>;
  /** What stands over the map, or `null` until it has drawn. */
  readonly children: ReactNode;
}) {
  const t = useTranslations(MAP_MESSAGES);
  return (
    <div className={styles.frame} data-use={use} role="group" aria-label={t('label', { position })}>
      {canvas === undefined ? null : <div ref={canvas} className={styles.canvas} aria-hidden="true" />}
      {children ?? (
        <p className={styles.loading} role="status">
          {t('loading')}
        </p>
      )}
      <a className={styles.credit} href={COPYRIGHT} target="_blank" rel="noopener noreferrer">
        {t('credit')}
      </a>
    </div>
  );
}
