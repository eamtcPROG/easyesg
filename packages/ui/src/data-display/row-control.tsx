import type { ReactNode } from 'react';
import styles from './row-control.module.css';

/**
 * A row's one control, in a list whose rows carry nothing else (task 293; `design_spec.md` §11.5, *Row actions*) —
 * S-40's *Enter*, *Withdraw request* and *Ask again*, S-42's *Enter*, S-47's *Open the report*.
 *
 * **Beside `RowActions`, not a flag on it.** That one keeps a slot for the ⋯ at the end of every row, which is right
 * where rows have menus and leaves a hole down the card where none does. Here a menu, on the rows that have one, is
 * **joined to the control's end**: the two are drawn as one box as wide as every other row's control.
 *
 * **Every row's control is as wide as the widest without a width being named**, `RowActions`' arrangement: the column
 * takes the table's `fit` and the control fills its cell. Its words start at one edge down the column, so icons before
 * them line up.
 *
 * **32px tall**, handed down as the properties `Button` and `OverflowMenu` read, with the corners the join squares and
 * the edge the two share. No state of its own: the control's and the menu's are theirs.
 */
export interface RowControlProps {
  /** A `Button`, or a link drawn as one. */
  readonly children: ReactNode;
  /** An `OverflowMenu`, joined to the control. */
  readonly menu?: ReactNode;
}

export function RowControl({ children, menu }: RowControlProps) {
  if (menu === undefined) return <div className={styles.single}>{children}</div>;
  return (
    <div className={styles.joined}>
      <div className={styles.control}>{children}</div>
      <div className={styles.menu}>{menu}</div>
    </div>
  );
}
