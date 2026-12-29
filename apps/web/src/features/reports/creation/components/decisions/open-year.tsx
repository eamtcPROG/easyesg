import { useFormatter, useTranslations } from 'next-intl';
import { dateRange } from '@/lib/date-range';
import { calendarDay } from '@/lib/legal-date';
import type { YearPeriod } from '../../tools/offered-years';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';
import { StatedFact } from './stated-fact';

/**
 * What stands beneath a year already open: its dates, and its due date where it has one. **Stated and not changed** —
 * the period exists, other people may be counting on it, and correcting it is S-14's (task 312).
 */
export function OpenYear({ period }: { readonly period: YearPeriod }) {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.year`);
  const format = useFormatter();

  return (
    <dl className={styles.facts}>
      <StatedFact label={t('dates')}>
        {dateRange({ format, from: calendarDay(period.start), to: calendarDay(period.end), as: 'calendar' })}
      </StatedFact>
      {period.due === null ? null : (
        <StatedFact label={t('due')}>{format.dateTime(calendarDay(period.due), 'calendar')}</StatedFact>
      )}
    </dl>
  );
}
