'use client';

import { TextField } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { KeyboardEvent } from 'react';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';
import { useCommitDraft } from './use-commit-draft';

/** The two keys that close the field, as the platform names them. */
const KEY = { ENTER: 'Enter', ESCAPE: 'Escape' } as const;

/**
 * The field a line's name is typed in (task 291), standing where the card's heading does while it is open. It keeps what
 * was typed when it is left or on Enter — no save button, as every value on the step (UX-34) — and puts the old name
 * back on Escape. A name that is refused keeps it open. **It says how it was closed**, because only a close from
 * the keyboard has a focus to return.
 */
export function LineRename({
  own,
  onName,
  onClose,
}: {
  readonly own: string;
  readonly onName: (name: string) => string | null;
  readonly onClose: (closing: { readonly byKey: boolean }) => void;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.line`);
  const { draft, error, edit, commit } = useCommitDraft({ value: own, onCommit: onName });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== KEY.ESCAPE && event.key !== KEY.ENTER) return;
    // The key is spent here: closing moves the focus to the pencil, where the rest of the same press would open the
    // field again.
    event.preventDefault();
    if (event.key === KEY.ESCAPE || commit()) onClose({ byKey: true });
  };

  return (
    <div className={styles.renaming}>
      <TextField
        label={t('description')}
        help={t('descriptionHelp')}
        // The reader has just asked to rename this line, so the field they asked for is where they are.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        value={draft}
        onChange={(event) => edit(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (commit()) onClose({ byKey: false });
        }}
        error={error}
      />
    </div>
  );
}
