import type { ReactNode } from 'react';
import styles from '../styles/access.module.css';

/** The ground a firm's page and a monitoring organization's stand on (task 289) — the views' own, without their tabs. */
export function AccessRecordFrame({ children }: { readonly children: ReactNode }) {
  return (
    <div className={styles.screen} data-sunken-ground>
      {children}
    </div>
  );
}
