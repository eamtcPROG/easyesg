import type { ReportingPeriod } from '@easyesg/contracts';
import { RadioGroup, RecordSection, Spinner } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { dateRange } from '@/lib/date-range';
import { calendarDay } from '@/lib/legal-date';
import { CREATION_QUESTION } from '../../tools/unanswered-question';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { NewReportNoPeriod } from '../states/new-report-no-period';
import { headingOf, QUESTION_ID } from './question-ids';

const ID = QUESTION_ID[CREATION_QUESTION.PERIOD];

/**
 * S-39's second question — which period, among the chosen entity's that can take a report. **It is on the page before
 * it can be answered** (project owner, 21 Dec 2026): until an entity is chosen its place says that is what it waits on,
 * so a reader sees all three questions at once and is never surprised by one appearing.
 *
 * **The dates stand beneath the year** as the label's second line: a fiscal year is a name the undertaking gives, and
 * the dates are what it covers.
 */
export function PeriodQuestion({
  entityId,
  periods,
  periodId,
  loading,
  missing,
  onChooseAction,
}: {
  readonly entityId?: string;
  readonly periods: readonly ReportingPeriod[];
  readonly periodId?: string;
  /** Another entity was chosen and its periods are on their way: the ones in hand are not its. */
  readonly loading: boolean;
  /** *Create the report* was pressed with this unanswered. */
  readonly missing: boolean;
  readonly onChooseAction: (periodId: string) => void;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.period`);
  const format = useFormatter();

  let answers: ReactNode;
  if (entityId === undefined) {
    answers = <p className={styles.waits}>{t('waits')}</p>;
  } else if (loading) {
    answers = (
      <p className={styles.waits} role="status">
        <Spinner /> {t('loading')}
      </p>
    );
  } else if (periods.length === 0) {
    answers = <NewReportNoPeriod entityId={entityId} />;
  } else {
    answers = (
      <RadioGroup
        className={styles.answers}
        labelledBy={headingOf(ID)}
        required
        value={periodId}
        onValueChange={onChooseAction}
        error={missing ? t('missing') : undefined}
        options={periods.map((period) => ({
          value: period.id,
          label: String(period.fiscalYear),
          description: dateRange({
            format,
            from: calendarDay(period.periodStart),
            to: calendarDay(period.periodEnd),
            as: 'calendar',
          }),
        }))}
      />
    );
  }

  return (
    <RecordSection id={ID} heading={t('title')} description={t('hint')}>
      {answers}
    </RecordSection>
  );
}
