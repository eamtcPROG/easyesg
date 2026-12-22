'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { SITE_MAP } from '../../../tools/site-standing';
import { SITE_MESSAGES } from '../shared/step-messages';
import styles from '../styles/site-map.module.css';
import type { SiteMapState } from './use-site-map';

/**
 * A site's map, or what is said where there is none (task 292; `design_spec.md` S-07 as amended 22 Dec 2026).
 *
 * **Every way of having no map says so and leads to the fields**, which answer the question by themselves: a map is how a
 * place is shown, never a condition of naming one. While it is on its way it keeps its height, so nothing the reader is
 * typing beneath it moves.
 */
export function SiteMap({
  position,
  map,
  point,
  near,
  onPlace,
}: {
  readonly position: number;
  readonly map: SiteMapState;
  readonly point: NearbyPoint | null;
  /** Another of the company's sites, asked as an empty map opens. */
  readonly near: () => NearbyPoint | null;
  readonly onPlace: (point: NearbyPoint) => void;
}) {
  const { frame } = map;
  return (
    <div ref={frame} className={styles.map}>
      <Standing position={position} map={map} point={point} near={near} onPlace={onPlace} />
    </div>
  );
}

function Standing({ position, map, point, near, onPlace }: Parameters<typeof SiteMap>[0]) {
  const t = useTranslations(`${SITE_MESSAGES}.map`);
  const { Canvas, extent } = map;

  switch (map.standing) {
    case SITE_MAP.OUTSIDE:
      return <p className={styles.none}>{t('outside')}</p>;
    case SITE_MAP.UNREADABLE:
      return <p className={styles.none}>{t('unreadable')}</p>;
    case SITE_MAP.UNDRAWABLE:
      return <p className={styles.none}>{t('undrawable')}</p>;
    case SITE_MAP.UNREACHABLE:
      return (
        <div className={styles.none} role="status">
          <p>{t('unreachable')}</p>
          <Button type="button" variant={BUTTON_VARIANT.SUBTLE} busy={map.retrying} onClick={map.again}>
            {t('again')}
          </Button>
        </div>
      );
    case SITE_MAP.READING:
    case SITE_MAP.DRAWN:
      return Canvas === null || extent === null ? (
        <div className={styles.frame} role="group" aria-label={t('label', { position })}>
          <p className={styles.loading}>{t('loading')}</p>
        </div>
      ) : (
        <Canvas
          key={map.attempt}
          extent={extent}
          position={position}
          point={point}
          near={near}
          onPlace={onPlace}
          onFault={map.fail}
        />
      );
  }
}
