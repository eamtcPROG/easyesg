'use client';

import { lastWayIn } from '../../tools/last-way-in';
import { useCredentials } from '../shared/credentials-context';
import styles from '../styles/credentials.module.css';
import { LastWayInWords } from './last-way-in-words';

/**
 * S-28's closing note (task 169; OQ-19 closed): which of the account's ways in cannot be removed, and why — said
 * **before** the reader tries, where the screen used to say it only as the api's refusal afterwards (UC-12, UX-70).
 *
 * **A note and not a `Callout`**, as the artboard draws it: a quiet aside on the reasoned tint with no title and no
 * action. A `Callout` carries three parts and announces itself as a status, and this is neither news nor a state a
 * reader changed. Nothing is drawn when either read failed: a note from half the facts would state what the screen
 * does not know (`last-way-in.ts`).
 */
export function LastWayInNote() {
  const { read } = useCredentials();
  const way = lastWayIn(read);
  if (way === null) return null;

  return (
    <p className={styles.note}>
      <LastWayInWords way={way} />
    </p>
  );
}
