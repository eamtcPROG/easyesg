import type { ReactNode } from 'react';
import { headingIdOf, type MarketingBandId } from './marketing-bands';
import styles from './marketing-band.module.css';

/** The grounds the bands stand on. `deep` turns its text light. */
export const BAND_GROUND = {
  PLAIN: 'plain',
  PALE: 'pale',
  MID: 'mid',
  DEEP: 'deep',
} as const;

export type BandGround = (typeof BAND_GROUND)[keyof typeof BAND_GROUND];

/**
 * One full-width band of the home: an addressable region named by its heading, on one ground, its content over the
 * page's measure.
 *
 * In `shared/` because the bands between the hero and the closing are drawn on it; those two stand on a floor and are
 * `marketing-room.tsx`'s.
 */
export function MarketingBand({
  band,
  ground,
  children,
}: {
  readonly band: MarketingBandId;
  readonly ground: BandGround;
  readonly children: ReactNode;
}) {
  return (
    <section id={band} aria-labelledby={headingIdOf(band)} className={styles.band} data-ground={ground}>
      {children}
    </section>
  );
}
