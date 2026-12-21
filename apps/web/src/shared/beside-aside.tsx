import type { ReactNode } from 'react';
import styles from './beside-aside.module.css';

/**
 * A list with its side card (task 289) — the card at the list's side where both fit, beneath it otherwise, and aligned
 * to its top: `RecordCard` places a record's `RecordAside` the same way, and a list is not a record.
 *
 * **Placed by the room the row has, never by the viewport** (`design_spec.md` OQ-13: no breakpoint above `wide` has a
 * value), so a window with a rail beside it and one without draw it by the same rule.
 *
 * **In `shared/`** because S-16's views and S-26 both draw it.
 */
export function BesideAside({ aside, children }: { readonly aside: ReactNode; readonly children: ReactNode }) {
  return (
    <div className={styles.room}>
      <div className={styles.layout}>
        <div className={styles.main}>{children}</div>
        {aside}
      </div>
    </div>
  );
}
