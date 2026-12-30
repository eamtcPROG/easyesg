'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MAP_USE } from '../../tools/map-use';
import { SITE_MAP } from '../../tools/site-standing';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';
import { MapFrame } from './map-frame';
import type { SiteOnMap } from './site-on-map';
import type { PinMove } from './use-pin-move';
import type { SiteMapState } from './use-site-map';

/**
 * What stands in a site's map, an arm per `SITE_MAP` standing.
 *
 * **Every way of having no map says so and leads to the fields**, which answer the question by themselves: a map is how a
 * place is shown, never a condition of naming one. While it is on its way it keeps its height and its line's, so nothing
 * the reader is typing beneath it moves.
 */
export function SiteMapContent({
  map,
  site,
  town,
  move,
}: {
  readonly map: SiteMapState;
  readonly site: SiteOnMap;
  /** Where its town is, once that is found. */
  readonly town: NearbyPoint | null;
  readonly move: PinMove;
}) {
  const t = useTranslations(MAP_MESSAGES);
  const { Drawn, extent } = map;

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
      return Drawn === null || extent === null ? (
        <div className={styles.awaited}>
          <MapFrame use={MAP_USE.CARD} position={site.position}>
            {null}
          </MapFrame>
        </div>
      ) : (
        <Drawn
          key={map.attempt}
          extent={extent}
          site={site}
          town={town}
          move={move}
          larger={map.larger}
          onLarger={map.enlarge}
          onClose={map.close}
          onFault={map.fail}
        />
      );
  }
}
