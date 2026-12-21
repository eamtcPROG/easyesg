'use client';

import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { X } from 'lucide-react';
import type { MouseEvent } from 'react';
import styles from '../../styles/entities.module.css';

/**
 * *× Remove* at the end of a row — an activity's, a site's, a subsidiary's (task 288). In `shared/` because all three
 * draw it.
 *
 * **A press on it takes no focus** (29 Sep 2026, project owner: *"if the field is not filled it does not remove it"*).
 * The press used to take focus from a blank name, which then showed its *required* message; the row grew, and the
 * removal moved out from under the pointer before the click completed. Keeping focus where it was means a row about to
 * go is never validated. A keyboard reader tabbing to it still moves focus, and the button is where focus lands.
 *
 * **Its visible word is short and its accessible name is whole** — *Remove* on screen, *Remove the site Depot Strășeni*
 * to a screen reader, which begins with the visible word as WCAG's *label in name* asks.
 */
const keepFocus = (event: MouseEvent<HTMLButtonElement>): void => event.preventDefault();

export function RemoveButton({
  word,
  name,
  onRemoveAction,
}: {
  readonly word: string;
  /** The accessible name, saying what goes. */
  readonly name: string;
  readonly onRemoveAction: () => void;
}) {
  return (
    <Button
      type="button"
      variant={BUTTON_VARIANT.SUBTLE}
      className={styles.remove}
      aria-label={name}
      onMouseDown={keepFocus}
      onClick={onRemoveAction}
    >
      <X aria-hidden="true" className={styles.glyph} />
      <span>{word}</span>
    </Button>
  );
}
