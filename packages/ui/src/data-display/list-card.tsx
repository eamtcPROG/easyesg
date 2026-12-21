import type { ReactNode } from 'react';
import styles from './list-card.module.css';

/**
 * List card — §11.5's Data display entry (task 286): the design review's list, a toolbar above a white card that holds
 * the table and, in its foot, the pager.
 *
 * **It composes and decides nothing.** The table is a `DataTable`, whose caption becomes the card's title; the pager a
 * `Pagination`; the toolbar a `ListToolbar`. The card hands the first two what they need to sit in it — no edge of
 * their own, the row's inset, the title's type — as inherited properties each reads with its own look as the fallback,
 * so a table outside a card is drawn as it was.
 *
 * **Which arm it draws is the screen's.** The children are the table, or a `ListCardMessage` holding whichever state
 * the screen is in; `IndexShell` keeps the rule that tells the two empties apart. A `loading` or `empty` prop here
 * would be that rule written twice.
 *
 * States (§8.1): rest · loading, a skeleton of the rows · empty, first use and filtered · error, recoverable and
 * permission · refresh, the rows staying while new ones arrive — every one but the first a `ListCardMessage`, or the
 * same table, in the same card. A card given no pager is a list the api answers whole (UX-141).
 */
export interface ListCardProps {
  /** A `ListToolbar`, above the card. It stays through every state, so a filter that emptied the list can be undone. */
  readonly toolbar?: ReactNode;
  /** A `DataTable`, or a `ListCardMessage`. */
  readonly children: ReactNode;
  /** A `Pagination`, in the card's foot. */
  readonly pager?: ReactNode;
}

export function ListCard({ toolbar, children, pager }: ListCardProps) {
  return (
    <div className={styles.list}>
      {toolbar}
      <div className={styles.card}>
        {children}
        {pager}
      </div>
    </div>
  );
}

/** What stands in the card in the table's place — an `EmptyState`, a `Callout`, a skeleton — inset as the rows are. */
export function ListCardMessage({ children }: { readonly children: ReactNode }) {
  return <div className={styles.message}>{children}</div>;
}
