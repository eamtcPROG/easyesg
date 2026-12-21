import type { ReactNode } from 'react';
import styles from './row-actions.module.css';

/**
 * A row's actions in a list card (task 286; `design_spec.md` §11.5) — one labelled control, saying what a reader would
 * do next with this row, then the ⋯ in a slot of its own.
 *
 * **Every row's control is as wide as the widest without a width being named.** The column takes the table's `fit`, so
 * it is as wide as its widest cell, and each control fills its cell: the widths agree in every language, where a number
 * would have fitted one. The slot after it is kept when a row has no menu, so the controls keep one edge down the list.
 *
 * **Both are 32px tall**, handed down as the property `Button` and `OverflowMenu` read — a row is not a prop either of
 * them should know about.
 *
 * No state of its own: the control's and the menu's are theirs. A row with nothing to do in it draws neither.
 */
export interface RowActionsProps {
  /** The one labelled control — a `Button`, or a link drawn as one. Absent where this row offers none. */
  readonly children?: ReactNode;
  /** The row's `OverflowMenu`. */
  readonly menu?: ReactNode;
}

export function RowActions({ children, menu }: RowActionsProps) {
  return (
    <div className={styles.actions}>
      <div className={styles.control}>{children}</div>
      <div className={styles.menu}>{menu}</div>
    </div>
  );
}
