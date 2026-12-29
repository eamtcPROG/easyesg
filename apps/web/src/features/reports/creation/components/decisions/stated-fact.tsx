import type { ReactNode } from 'react';
import styles from '../shared/report-creation.module.css';

/**
 * One thing S-39 states rather than asks — a year's dates, the due date it was opened with — as a word and its value, in
 * a `<dl>` its caller draws. **Text and not a disabled field** (UX-13): there is nothing here to answer.
 */
export function StatedFact({
  label,
  action,
  children,
}: {
  readonly label: string;
  /** What changes it, on the value's line: a text button. */
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.fact}>
      <dt className={styles.factLabel}>{label}</dt>
      <dd className={styles.factValue}>
        <span>{children}</span>
        {action}
      </dd>
    </div>
  );
}
