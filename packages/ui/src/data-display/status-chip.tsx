import type { ReactNode } from 'react';
import type { StatusMeaning } from './status-chip-vocabulary';
import styles from './status-chip.module.css';

/**
 * Status chip — §11.5's Data display entry: a short, non-interactive label for the state a row is in.
 *
 * **Coloured by what the state means** (task 286): the caller names one of `STATUS_MEANING`'s five and never a tone, so
 * a pill reads the same on every screen of both applications.
 *
 * **The colour is never the sole carrier (UX-102).** The chip always renders its own text, so a reader who cannot
 * distinguish the colours reads the state anyway. That is why there is no icon-only variant and no `title`-attribute
 * form.
 *
 * `--radius-pill` is reserved by the token set for exactly this component ("status chips only"), so a pill shape
 * anywhere else in the product is a mistake with a name.
 *
 * **Not a Badge.** §11.5 lists both, and the split is what each is for: a Badge counts or marks (unread, new), a Status
 * chip names the state of the thing beside it.
 *
 * States (§8.1): one per meaning, each a settled fact by the time it is drawn. An error the reader must fix is a
 * Callout, which carries the three parts a chip has no room for.
 */
export interface StatusChipProps {
  readonly meaning: StatusMeaning;
  /** The state, in words, after a decorative glyph where the state has one of its own. Localized by the caller, like
   *  every string in this package. */
  readonly children: ReactNode;
}

export function StatusChip({ meaning, children }: StatusChipProps) {
  return <span className={`${styles.chip} ${styles[meaning]}`}>{children}</span>;
}
