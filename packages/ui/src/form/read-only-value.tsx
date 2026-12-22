import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { READ_ONLY_KIND } from './read-only-value-vocabulary';
import styles from './read-only-value.module.css';

/**
 * Read-only value — §11.5's Form controls entry (task 286): an answer that cannot be changed here, in the box it was
 * given in.
 *
 * **Not a disabled field** (UX-13). A greyed input is announced as a control that is unavailable, cannot be reached by
 * keyboard and is drawn too faint to read; this is text, at a field's height so a form keeps its rhythm.
 *
 * **The lock says why, in words as well**: the glyph alone would leave a screen reader with a value and no reason it
 * will not open. So a locked value requires its words and one changed elsewhere cannot be given any. **An answer nobody
 * gave is either** (task 290): behind the lock on a filed report, and with `null` where the question is another page's —
 * C3 shows B3's figure whether or not B3 holds one — so leaving the lock out is said, never forgotten.
 *
 * It draws no label: it stands where a control would, under a field's own question or label.
 *
 * States (§8.1): the three kinds. Nothing here takes focus, so there is no hover, focus or invalid.
 */
type ReadOnlyValueLock =
  | {
      readonly kind: typeof READ_ONLY_KIND.LOCKED;
      /** What the lock says — *Locked: this report is filed*. Localized by the caller. */
      readonly lockLabel: string;
    }
  | { readonly kind: typeof READ_ONLY_KIND.NOT_ANSWERED; readonly lockLabel: string | null }
  | { readonly kind: typeof READ_ONLY_KIND.ELSEWHERE; readonly lockLabel?: never };

export type ReadOnlyValueProps = ReadOnlyValueLock & {
  /** The value, formatted for the reader — or, where nothing was answered, the words that say so. */
  readonly children: ReactNode;
  /** The value's unit, inside the box after a hairline. */
  readonly unit?: ReactNode;
};

export function ReadOnlyValue({ kind, lockLabel, unit, children }: ReadOnlyValueProps) {
  return (
    <div className={kind === READ_ONLY_KIND.NOT_ANSWERED ? `${styles.box} ${styles.unanswered}` : styles.box}>
      {lockLabel === undefined || lockLabel === null ? null : (
        <span className={styles.lock}>
          <Lock aria-hidden="true" className={styles.glyph} />
          <span className={styles.visuallyHidden}>{lockLabel}</span>
        </span>
      )}
      <span className={styles.value}>{children}</span>
      {unit === undefined ? null : <span className={styles.unit}>{unit}</span>}
    </div>
  );
}
