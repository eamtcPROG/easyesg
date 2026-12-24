import type { ReactNode } from 'react';
import styles from './list-toolbar.module.css';

/**
 * A list card's toolbar (task 286; `design_spec.md` §11.5) — the search, the filters and the primary action on one row
 * above the card, the action at the row's end; below the compact boundary, one under another at the full width.
 *
 * **Three slots rather than children**, because the row's shape is what this exists for: a search gives way before a
 * filter does, and the action stands apart from both. Each is optional — S-14 has no search, a read-only role no
 * action — and a toolbar of none is not drawn.
 *
 * It holds no form: a `SearchField` stands in the caller's own `role="search"` form, since what a search does with its
 * words is the screen's.
 */
export interface ListToolbarProps {
  /** The caller's search form, around a `SearchField`. */
  readonly search?: ReactNode;
  /** The filters, each a `Select` or a `SegmentedControl`. */
  readonly filters?: ReactNode;
  /** The list's one primary action — *New report*. */
  readonly action?: ReactNode;
}

export function ListToolbar({ search, filters, action }: ListToolbarProps) {
  if (!search && !filters && !action) return null;

  return (
    <div className={styles.toolbar}>
      {search ? <div className={styles.search}>{search}</div> : null}
      {filters ? <div className={styles.filters}>{filters}</div> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
