'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Plus } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import styles from '../../styles/entities.module.css';

/**
 * A row collection's frame: the rows as an ordered list, a sentence where there are none, and the add control as the
 * frame's last line, across it. In `shared/` because the sites and the boundary both draw it.
 *
 * **Ordered**, because a row's position is what names it before it has a name of its own. **The add control closes the
 * frame** (task 288, as the review's board draws it), so it reads as the place the next row goes. Read-only, it is not
 * drawn at all (UX-13) — the rows stay.
 */
export function RowList({
  count,
  empty,
  addLabel,
  addButton,
  readOnly,
  onAddAction,
  children,
}: {
  /** How many rows there are, removed ones included — they still stand on screen. */
  readonly count: number;
  /** What an empty collection says, in the caller's words. */
  readonly empty: string;
  readonly addLabel: string;
  /** Where focus goes when a row that was never saved is removed. */
  readonly addButton: RefObject<HTMLButtonElement | null>;
  readonly readOnly: boolean;
  readonly onAddAction: () => void;
  /** `EditableRow`s and `RemovedRow`s, each its own list item. */
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.rows}>
      {count === 0 ? (
        <p className={styles.rowsEmpty}>{empty}</p>
      ) : (
        <ol className={styles.rowList}>{children}</ol>
      )}
      {readOnly ? null : (
        <Button
          ref={addButton}
          type="button"
          variant={BUTTON_VARIANT.SUBTLE}
          className={styles.addRow}
          onClick={onAddAction}
        >
          <Plus aria-hidden="true" className={styles.glyph} />
          {addLabel}
        </Button>
      )}
    </div>
  );
}
