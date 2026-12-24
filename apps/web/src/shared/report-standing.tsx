import type { ReportValidationSummary } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { ReportCompletion } from './report-completion';
import styles from './report-completion.module.css';

/**
 * How a report stands, as a row of a list says it (task 288; `design_spec.md` S-05, S-06): its state in words first, then
 * the last run's completion — a bar, *17 of 20 modules complete* and what is outstanding — **in that order on every row**,
 * so a column of them is read down rather than across. Where no run has made a count, *not checked yet* stands beside
 * the state and no bar is drawn.
 *
 * **In `shared/` because S-05's table and S-06's both draw it**, each with its own chips: what a standing is called is
 * the screen's, and the shape of the cell is not.
 */
export function ReportStanding({
  validation,
  children,
}: {
  /** The last run's counts, `null` where none has made one, and absent where there is no report to count. */
  readonly validation?: ReportValidationSummary | null;
  /** The state's chips, and whatever the screen says beside them. */
  readonly children: ReactNode;
}) {
  return (
    <span className={styles.standing}>
      {children}
      {validation === undefined ? null : <ReportCompletion validation={validation} />}
    </span>
  );
}
