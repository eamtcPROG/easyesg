import { Panel } from '@easyesg/ui';
import type { ReactNode } from 'react';
import styles from './focus-card.module.css';

/**
 * The one card of the one-card layout (task 287; `design_spec.md` §4.6): everything the step needs, and its one primary
 * button across the card's width at the foot.
 *
 * **A button placed straight in the card is the card's width**, because the body is a column that stretches what it
 * holds. So no screen sets a width, and a control that must not stretch stands in a paragraph.
 *
 * **`head` runs edge to edge above the body** — S-03's details, S-36's steps, S-43's documents, S-04's kinds, S-37's list. It is a slot
 * because each draws its own ground and its own rule beneath.
 *
 * **`beneath` is whatever leads elsewhere** — *Sign in*, *Sign out*, *Create another organisation* — centred under the
 * card. Here rather than beside it in each screen, so the distance between the two is one decision.
 *
 * **A composition of the inventory's `Panel`, not an addition to it** (UX-89). The console's card of the same name (task
 * 294) is another anatomy, holding the realm's name and the screen's title, where these stand above this one.
 *
 * In `shared/` because `identity` and `organization` both draw it.
 */
export function FocusCard({
  head,
  beneath,
  children,
}: {
  readonly head?: ReactNode;
  readonly beneath?: ReactNode;
  /** Absent where the head is all the card holds — S-37's list. */
  readonly children?: ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <Panel className={styles.card}>
        {head}
        {children ? <div className={styles.body}>{children}</div> : null}
      </Panel>
      {beneath ? <div className={styles.beneath}>{beneath}</div> : null}
    </div>
  );
}
