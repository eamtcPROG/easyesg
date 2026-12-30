'use client';

import type { NearbyPoint } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Check, Move, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatCoordinates } from '@/lib/coordinates';
import { MAP_MESSAGES } from '../shared/location-messages';
import styles from '../styles/map.module.css';

/**
 * The one line beneath a site's map (task 315; `design_spec.md` S-07 as amended 30 Dec 2026): how the pin is put where the
 * site is, and after a move that it moved and the address did not, with the way back.
 *
 * **One height whatever it says**, or the fields beneath would jump under a hand that has just let go of the pin. **It is
 * announced**, with the coordinates for a reader who cannot see where the pin landed.
 *
 * The button that puts a pin in the middle is the keyboard's way to a first one and shows itself when the keyboard
 * reaches it: a reader who can press the map is told to.
 */
export function MapLine({
  point,
  moved,
  onMiddle,
  onUndo,
}: {
  readonly point: NearbyPoint | null;
  readonly moved: boolean;
  /** `null` until there is a map to have a middle. */
  readonly onMiddle: (() => void) | null;
  readonly onUndo: () => void;
}) {
  const t = useTranslations(MAP_MESSAGES);
  return (
    <div className={styles.line}>
      <p className={styles.how} data-moved={moved || undefined} role="status">
        {moved ? <Check aria-hidden="true" /> : <Move aria-hidden="true" />}
        <span>{moved ? t('moved') : point === null ? t('place') : t('adjust')}</span>
        {moved && point !== null ? (
          <span className={styles.said}>{t('movedTo', { coordinates: formatCoordinates(point) })}</span>
        ) : null}
      </p>
      {moved ? (
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onUndo}>
          <Undo2 aria-hidden="true" />
          {t('undo')}
        </Button>
      ) : point === null && onMiddle !== null ? (
        <div className={styles.middle}>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onMiddle}>
            {t('placeInMiddle')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
