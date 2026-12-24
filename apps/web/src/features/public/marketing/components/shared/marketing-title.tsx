import type { ReactNode } from 'react';
import { headingIdOf, type MarketingBandId } from './marketing-bands';
import styles from './marketing-title.module.css';

/**
 * A band's `<h2>`, which names its region.
 *
 * In `shared/` because every band below the hero carries one, each in its own place: beside the choices, above a
 * lede, in the first of two columns.
 */
export function MarketingTitle({ band, children }: { readonly band: MarketingBandId; readonly children: ReactNode }) {
  return (
    <h2 id={headingIdOf(band)} className={styles.title}>
      {children}
    </h2>
  );
}
