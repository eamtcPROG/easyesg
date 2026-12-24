'use client';

import type { ReportingPeriod } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { calendarDay } from '@/lib/legal-date';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';

/**
 * A locked period's values, as text (task 288; UX-13) — not the form with its controls greyed, which a keyboard cannot
 * reach and a screen reader announces as unavailable. **What is stored, never what was typed**: edits left unsaved when
 * the lock was made were not part of what it locked.
 */
export function LockedPeriodFacts({ period }: { readonly period: ReportingPeriod }) {
  const t = useTranslations(PERIODS_MESSAGES);
  const format = useFormatter();
  const day = (date: NonNullable<ReportingPeriod['dueDate']>) => format.dateTime(calendarDay(date), 'calendar');

  const facts = [
    { term: t('record.fiscalYear'), value: String(period.fiscalYear) },
    { term: t('record.due'), value: period.dueDate ? day(period.dueDate) : t('columns.dueNone') },
    { term: t('record.start'), value: day(period.periodStart) },
    { term: t('record.end'), value: day(period.periodEnd) },
  ];

  return (
    <dl className={styles.facts}>
      {facts.map(({ term, value }) => (
        <div key={term} className={styles.fact}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
