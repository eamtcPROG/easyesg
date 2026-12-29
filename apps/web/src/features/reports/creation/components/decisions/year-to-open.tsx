import { DateField, type ReportingPeriodValue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { DATE_ID } from './question-ids';
import { YearDates, type DateProblems } from './year-dates';

export type YearDetails = Omit<ReportingPeriodValue, 'fiscalYear'>;

/**
 * What stands beneath a year nobody has opened: the dates it will be opened with, and its due date (task 312; FR-21).
 *
 * **The due date is asked here, and optional**, because it is what the deadline notices count down to: opened without
 * one from this screen, a year would never remind anybody, and nothing would say so.
 */
export function YearToOpen({
  period,
  changingDates,
  problems,
  onChangeDatesAction,
  onEditAction,
}: {
  readonly period: ReportingPeriodValue;
  readonly changingDates: boolean;
  readonly problems: DateProblems;
  readonly onChangeDatesAction: () => void;
  readonly onEditAction: (patch: Partial<YearDetails>) => void;
}) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.year`);

  return (
    <div className={styles.facts}>
      <YearDates
        start={period.start}
        end={period.end}
        changing={changingDates}
        problems={problems}
        onChangeAction={onChangeDatesAction}
        onEditAction={onEditAction}
      />
      <div className={styles.due}>
        <DateField
          id={DATE_ID.due}
          label={t('dueOptional')}
          help={t('dueHelp')}
          value={period.due}
          onChange={(event) => onEditAction({ due: event.target.value })}
        />
      </div>
    </div>
  );
}
