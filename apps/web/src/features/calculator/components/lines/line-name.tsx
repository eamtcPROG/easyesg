'use client';

import { TextField } from '@easyesg/ui';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type KeyboardEvent } from 'react';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';
import { useCommitDraft } from './use-commit-draft';

/** The two keys that close the field, as the platform names them. */
const KEY = { ENTER: 'Enter', ESCAPE: 'Escape' } as const;

/**
 * The line's name as its card's heading, renamed in place (task 291): the pencil turns the heading into the field, which
 * keeps what was typed when it is left or on Enter — no save button, as every value on the step (UX-34) — and puts the
 * old name back on Escape. **Emptied, the line takes its source's name again.**
 *
 * **Closed from the keyboard, focus returns to the pencil**; left with the pointer it goes where the reader put it. The
 * pencil is not in the page while the field is, so it takes the focus as it comes back rather than at the keystroke.
 */
export function LineName({
  name,
  own,
  readOnly,
  onName,
}: {
  /** What the card is headed — the reporter's name for the line, or its source's. */
  readonly name: string;
  /** The reporter's own name alone, `''` where they gave none. */
  readonly own: string;
  readonly readOnly: boolean;
  /** Answers the refusal's words, or `null`. */
  readonly onName: (name: string) => string | null;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.line`);
  const [renaming, setRenaming] = useState(false);
  const returning = useRef(false);

  if (renaming) {
    return (
      <RenameField
        own={own}
        onName={onName}
        onClose={({ byKey }) => {
          returning.current = byKey;
          setRenaming(false);
        }}
      />
    );
  }
  return (
    <div className={styles.nameRow}>
      <h3 className={styles.name}>{name}</h3>
      {readOnly ? null : (
        <button
          type="button"
          ref={(pencil) => {
            if (pencil === null || !returning.current) return;
            returning.current = false;
            pencil.focus();
          }}
          className={styles.rename}
          aria-label={t('renameLabel', { name })}
          title={t('rename')}
          onClick={() => setRenaming(true)}
        >
          <Pencil aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function RenameField({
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
