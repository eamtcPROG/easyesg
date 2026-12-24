import type { ReactNode } from 'react';
import styles from './marketing-columns.module.css';

/**
 * A band's title beside what it introduces, one above the other below the wide frame.
 *
 * In `shared/` because three bands are laid out so: the files, who sees the answers, and the quick answers.
 */
export function MarketingColumns({ children }: { readonly children: ReactNode }) {
  return <div className={styles.columns}>{children}</div>;
}
