import { useFormatter } from 'next-intl';
import type { ReactNode } from 'react';
import { CompletionBar } from './completion-bar';
import styles from './completion-percent.module.css';

/**
 * A report's completion in a table of many clients (task 293; `design_spec.md` S-42, S-47): the thin bar, the percentage
 * the api answered beside it, and beneath them where it was read from, where the screen says so.
 *
 * **Directive-free and not async**, so a Client Component's cell draws it. **In `shared/`** because the advisor's board
 * and the monitor's both draw it, and one drawing keeps the two comparable.
 */
export function CompletionPercent({
  percent,
  note,
}: {
  /** The api's own figure, 0 … 100. */
  readonly percent: number;
  /** *from a draft* — a quieter line beneath. */
  readonly note?: ReactNode;
}) {
  const format = useFormatter();
  return (
    <span className={styles.completion}>
      <span className={styles.share}>
        <CompletionBar percent={percent} />
        <span className={styles.percent}>{format.number(percent / 100, 'percent')}</span>
      </span>
      {note ? <span className={styles.note}>{note}</span> : null}
    </span>
  );
}
