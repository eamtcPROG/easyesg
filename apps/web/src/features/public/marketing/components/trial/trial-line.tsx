import type { ReactNode } from 'react';
import styles from './trial-line.module.css';

/** One line of the example report — what it reports and its figure, marked when the chosen answer is what filled it. */
export function TrialLine({
  name,
  marked,
  children,
}: {
  readonly name: string;
  readonly marked: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.line}>
      <dt>{name}</dt>
      <dd className={styles.figure} data-marked={marked ? '' : undefined}>
        {children}
      </dd>
    </div>
  );
}
