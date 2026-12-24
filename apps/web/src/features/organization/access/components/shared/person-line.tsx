import type { ReactNode } from 'react';
import styles from '../styles/access.module.css';

/**
 * One person as S-16 writes them (task 289): what stands for them, their name with a word beside it where there is one,
 * and under it the line that says which account or whose person they are.
 *
 * **In `components/shared/` on its admission test**: *People*'s rows, a firm's page and a monitoring organization's.
 */
export function PersonLine({
  disc,
  name,
  mark,
  detail,
}: {
  /** A `PersonDisc`, or an invitation's envelope. */
  readonly disc: ReactNode;
  readonly name: ReactNode;
  /** Beside the name — *you*. */
  readonly mark?: ReactNode;
  readonly detail?: ReactNode;
}) {
  return (
    <span className={styles.person}>
      {disc}
      <span className={styles.personWords}>
        <span className={styles.personHead}>
          <span className={styles.personName}>{name}</span>
          {mark ? <span className={styles.sub}>{mark}</span> : null}
        </span>
        {detail ? <span className={styles.sub}>{detail}</span> : null}
      </span>
    </span>
  );
}
