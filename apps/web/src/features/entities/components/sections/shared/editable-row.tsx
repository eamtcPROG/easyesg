'use client';

import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';
import { RemoveButton } from './remove-button';

/**
 * One row of a collection, open for editing (28 Sep 2026): a header line holding the row's name and its removal, and
 * the row's fields beneath it. In `shared/` because the sites and the boundary both draw it.
 *
 * **This app's rather than `packages/ui`'s `Fieldset`**, which S-07's repeating rows use, because the anatomy differs
 * (UX-89 as amended): the Fieldset's name sits on its border and its action is laid over the corner of its first line,
 * which a row of fields side by side fills — so the removal sat on a label. Here the header is a line of its own.
 * **A group named by its header**, which is what a `fieldset` and its legend are to assistive technology.
 *
 * **The removal is on the header line**, so nothing a field says beneath it can move it (`RemoveButton` says why that
 * matters).
 */
export function EditableRow({
  name,
  removeLabel,
  readOnly,
  onRemoveAction,
  children,
}: {
  /** The row's name as typed, or its position until it has one. */
  readonly name: string;
  /** The removal's accessible name, naming the row. */
  readonly removeLabel: string;
  readonly readOnly: boolean;
  readonly onRemoveAction: () => void;
  /** The row's fields. */
  readonly children: ReactNode;
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.rows`);
  const nameId = useId();

  return (
    <li className={styles.row}>
      <div role="group" aria-labelledby={nameId} className={styles.rowGroup}>
        <div className={styles.rowHead}>
          <span id={nameId} className={styles.rowName}>
            {name}
          </span>
          {readOnly ? null : (
            <RemoveButton word={t('remove')} name={removeLabel} onRemoveAction={onRemoveAction} />
          )}
        </div>
        <div className={styles.rowFields}>{children}</div>
      </div>
    </li>
  );
}
