'use client';

import { Button, BUTTON_VARIANT, keepFocus } from '@easyesg/ui';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MouseEvent } from 'react';
import type { ListRow } from '../../../tools/list-row';
import type { AskedRow } from '../../../tools/list-rows-state';
import { givenNameIn } from '../../../tools/row-name';
import { ROW_REMOVAL, rowHoldsAnswer, rowRemoval } from '../../../tools/row-removal';
import { useAutosaveNow, useAutosaveSelector } from '../../providers/autosave-context';
import { GROUP_MESSAGES } from '../shared/step-messages';
import type { NameRow } from '../shared/use-row-names';
import styles from '../styles/step.module.css';
import { addRowId } from './focus-after-removal';
import { leaveField } from './leave-field';

/**
 * A row's foot: *Add a site* on the list's last (task 179.2), and *Remove* on every row there is something to take away
 * from (task 313; `architecture.md` §12.5.6's task-313 row (5)). At the foot rather than on the legend's line, where it
 * lay over the first field's marker.
 *
 * **It follows the row's own answers**, unsent ones included, because they decide what a press does: a row that holds
 * nothing goes at once, and one that holds something is asked about first. **It asks again as a press is released**,
 * when the field the reader was still typing in has been left (`leave-field.ts`), so what was typed counts.
 */
export function RowFoot({
  row,
  of,
  nameRow,
  add,
  onDrop,
  onAsk,
}: {
  readonly row: ListRow;
  /** How many rows the list shows. */
  readonly of: number;
  readonly nameRow: NameRow;
  /** *Add*, on the list's last row alone. */
  readonly add: { readonly label: string; readonly onAdd: () => void } | null;
  readonly onDrop: (row: ListRow) => void;
  readonly onAsk: (asked: AskedRow) => void;
}) {
  const t = useTranslations(GROUP_MESSAGES);
  const answered = useAutosaveSelector((state) => rowHoldsAnswer({ state, row }));
  const given = useAutosaveSelector((state) => givenNameIn({ state, row }));
  const now = useAutosaveNow();
  const removal = rowRemoval({ row, of, answered });
  if (add === null && removal === ROW_REMOVAL.NOT_OFFERED) return null;

  const name = nameRow({ row, given });
  const remove = (event: MouseEvent<HTMLButtonElement>): void => {
    leaveField(event);
    const state = now();
    if (rowRemoval({ row, of, answered: rowHoldsAnswer({ state, row }) }) === ROW_REMOVAL.AT_ONCE) onDrop(row);
    else onAsk({ row, name: nameRow({ row, given: givenNameIn({ state, row }) }) });
  };

  return (
    <div className={styles.groupFoot}>
      {add === null ? null : (
        <Button
          id={addRowId(row.axis)}
          variant={BUTTON_VARIANT.SECONDARY}
          type="button"
          onMouseDown={keepFocus}
          onClick={(event) => {
            leaveField(event);
            add.onAdd();
          }}
        >
          {add.label}
        </Button>
      )}
      {removal === ROW_REMOVAL.NOT_OFFERED ? null : (
        <Button
          type="button"
          variant={BUTTON_VARIANT.SUBTLE}
          className={styles.removeRow}
          // Begins with the visible word (WCAG 2.2 SC 2.5.3), and says which of several alike rows it removes.
          aria-label={t('removal.removeNamed', { row: name.text })}
          onMouseDown={keepFocus}
          onClick={remove}
        >
          <X aria-hidden="true" />
          {t('removal.remove')}
        </Button>
      )}
    </div>
  );
}
