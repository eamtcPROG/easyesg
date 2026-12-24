'use client';

import type { ReportingEntity, ReportingPeriod } from '@easyesg/contracts';
import { ConsequenceDialogue } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { dateRange } from '@/lib/date-range';
import { calendarDay } from '@/lib/legal-date';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * The question before a lock (UC-57; UX-70, UX-71): which company's which period, by its dates, then what can no longer
 * change, what stays, and the only way back and what that leaves behind.
 *
 * **The dates are the stored ones**, since those are what the lock fixes; an edit not saved is not in it.
 */
export function LockPeriodDialog({
  entity,
  period,
  open,
  busy,
  onConfirmAction,
  onCancelAction,
}: {
  readonly entity: Pick<ReportingEntity, 'name'>;
  readonly period: ReportingPeriod;
  readonly open: boolean;
  readonly busy: boolean;
  readonly onConfirmAction: () => void;
  readonly onCancelAction: () => void;
}) {
  const t = useTranslations(`${PERIODS_MESSAGES}.lock`);
  const format = useFormatter();
  const year = String(period.fiscalYear);

  return (
    <ConsequenceDialogue
      open={open}
      object={entity.name}
      detail={t('detail', {
        year,
        dates: dateRange({
          format,
          from: calendarDay(period.periodStart),
          to: calendarDay(period.periodEnd),
          as: 'calendar',
        }),
      })}
      title={t('title', { year })}
      consequence={t('consequence')}
      retained={t('retained')}
      undo={t('compensating')}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      busy={busy}
      onConfirm={onConfirmAction}
      onCancel={onCancelAction}
    />
  );
}
