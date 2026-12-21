import type { ReactNode } from 'react';
import styles from './record-fields.module.css';

/**
 * A record card's fields, two to a row where the card has the room and one to a row where it has not (task 288;
 * `design_spec.md` §4.6) — the review's form grid, on every card it drew.
 *
 * **By the card's width, never the window's**: a card beside a side column is narrower than the page it is on.
 *
 * A field that wants a row of its own is not passed here; it stands in the section, below or above the grid.
 */
export function RecordFields({ children }: { readonly children: ReactNode }) {
  return <div className={styles.fields}>{children}</div>;
}

/**
 * What a field asks, **beside it** rather than beneath, where the row holds that field alone. Placed after its field in
 * the same `RecordFields`; the field names it by `describedBy`, so a screen reader hears it with the control as it
 * would a help line of the control's own.
 */
export function RecordFieldHelp({ id, children }: { readonly id: string; readonly children: ReactNode }) {
  return (
    <p id={id} className={styles.help}>
      {children}
    </p>
  );
}
