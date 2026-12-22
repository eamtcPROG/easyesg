'use client';

import type { Calculator } from '@easyesg/contracts';
import { Button } from '@easyesg/ui';
import { FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCalculator } from '@/client/calculator/use-calculator';
import { useAutosaveSelector } from '@/features/wizard/components/providers/autosave-context';
import { hasUnsynced, isLineRemoval, isQueuedLine } from '@/features/wizard/tools/autosave-state';
import { RUN_STANDING, runStanding, type RunStanding } from '../../tools/run-standing';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { REFUSAL_ABOUT } from '../../tools/refusal-about';
import { RequestRefusal } from '../shared/request-refusal';
import { useRecordRun } from '../shared/use-record-run';
import styles from '../styles/summary.module.css';
import { FactorSetCell } from './factor-set-cell';
import { ScopeCell } from './scope-cell';

/**
 * *What goes back to B3* (tasks 39.2, 291; UC-33): Scope 1 and location-based Scope 2 as the lines come to now, what
 * each leaves out, the factor set they are against and when B3 last took its figures from it — and the one act, *use
 * these figures in B3*, which records the run and hands back to B3.
 *
 * **First on the page, over the lines it adds up, and the page's one solid button** (`design_spec.md` S-09, amended
 * 22 Dec 2026). **The totals follow the lines and nothing is written into B3 until the button is pressed** — §12.5.6's
 * task-38.1 row declining a run per keystroke, said to the reader.
 *
 * **The button says why it waits** (`run-standing.ts`) rather than greying out silently: offline, a line still being
 * saved, a line the set no longer covers. A refusal from the api is shown here in its own three parts.
 */
export function CalculatorSummary({
  reportId,
  initial,
  readOnly,
}: {
  readonly reportId: string;
  readonly initial: Calculator;
  readonly readOnly: boolean;
}) {
  const t = useTranslations(`${CALCULATOR_MESSAGES}.summary`);
  // What the summary turns on, each on its own (task 276.2): a flush starting or its budget elapsing draws none of it.
  const committedLines = useAutosaveSelector((queue) => queue.committedLines);
  const connection = useAutosaveSelector((queue) => queue.connection);
  const unsynced = useAutosaveSelector(hasUnsynced);
  // A line still in the queue counts: it is a line the reader has, and the queue is the reason the run waits.
  const queuedLines = useAutosaveSelector(
    (queue) => Object.values(queue.pending).filter((each) => isQueuedLine(each.write) && !isLineRemoval(each.write)).length,
  );
  const calculator = useCalculator({ reportId, initial, committedLines });
  const { record, pending, failure } = useRecordRun(reportId);

  const standing = runStanding({
    readOnly,
    hasFactorSet: calculator.factorSet !== null,
    lines: calculator.sources.length + queuedLines,
    connection,
    unsynced,
    uncovered: calculator.working?.uncovered.length ?? 0,
  });
  // Why the button waits, in words — literal keys, so a reason the catalogue does not word fails `pnpm typecheck`.
  const waiting: Readonly<Record<Exclude<RunStanding, typeof RUN_STANDING.READY | typeof RUN_STANDING.READ_ONLY>, string>> = {
    [RUN_STANDING.NO_FACTOR_SET]: t('standing.no_factor_set'),
    [RUN_STANDING.NO_LINES]: t('standing.no_lines'),
    [RUN_STANDING.OFFLINE]: t('standing.offline'),
    [RUN_STANDING.UNSENT]: t('standing.unsent'),
    [RUN_STANDING.UNCOVERED]: t('standing.uncovered', { count: calculator.working?.uncovered.length ?? 0 }),
  };

  return (
    <section className={styles.summary} aria-labelledby="calculator-summary-heading">
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true">
          <FileText />
        </span>
        <div className={styles.words}>
          <h2 id="calculator-summary-heading" className={styles.heading}>
            {t('heading')}
          </h2>
          {readOnly ? null : (
            <p className={styles.note}>
              {standing === RUN_STANDING.READY || standing === RUN_STANDING.READ_ONLY ? t('note') : waiting[standing]}
            </p>
          )}
        </div>
        {readOnly ? null : (
          <Button busy={pending} disabled={standing !== RUN_STANDING.READY} onClick={record}>
            {t('use')}
          </Button>
        )}
      </div>
      {failure === null ? null : (
        <div className={styles.refusal}>
          <RequestRefusal failure={failure} about={REFUSAL_ABOUT.RUN} />
        </div>
      )}
      <dl className={styles.cells}>
        {(calculator.working?.scopes ?? []).map((scope) => (
          <ScopeCell key={scope.ghgScope} scope={scope} precision={calculator.precision} />
        ))}
        {calculator.factorSet === null ? null : (
          <FactorSetCell label={calculator.factorSet.label} lastUsedAt={calculator.latestRun?.recordedAt ?? null} />
        )}
      </dl>
    </section>
  );
}
