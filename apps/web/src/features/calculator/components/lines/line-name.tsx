'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import styles from '../styles/line-card.module.css';
import { LineRename } from './line-rename';

/**
 * The line's name as its card's heading, renamed in place (task 291): the pencil turns the heading into the field
 * (`LineRename`), and closing the field turns it back. **Emptied, the line takes its source's name again.**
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
      <LineRename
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
