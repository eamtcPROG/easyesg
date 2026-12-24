import type { ReactNode } from 'react';
import styles from './enrolment-code.module.css';

/**
 * The base32 secret an authenticator is set up with by hand — the other half of the Enrolment code (§11.5, task 143), and
 * a part of its own since task 289, for the reason `enrolment-symbol.tsx` gives.
 *
 * **In groups of four, and the gaps are drawn rather than typed.** Thirty-two letters in one run lose the reader's place;
 * a space between the groups would keep it and travel with a selection into whatever the key is pasted in. So the text
 * is the key whole, and the stylesheet sets the groups apart.
 *
 * `translate="no"`: a translating browser would otherwise rewrite a key made of letters.
 */
export interface EnrolmentKeyProps {
  readonly secret: string;
  /** What the reader does with it, at the box's end — *Copy*. The caller's, since copying is behaviour and has words. */
  readonly action?: ReactNode;
}

const GROUP = /.{1,4}/gu;

export function EnrolmentKey({ secret, action }: EnrolmentKeyProps) {
  // Keyed by place: two groups of one key may hold the same four letters.
  const groups = secret.match(GROUP) ?? [];

  return (
    <div className={styles.key}>
      <p className={`t-code ${styles.secret}`} translate="no">
        {groups.map((group, place) => (
          <span key={place} className={styles.group}>
            {group}
          </span>
        ))}
      </p>
      {action}
    </div>
  );
}
