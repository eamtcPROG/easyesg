'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';

/**
 * *Totals* where clients are shown and none holds a figure of the columns chosen (task 293) — how a report stands just
 * after a company names it. Never *no match*, whose way out is clearing filters that hid nobody; the step here is S-47,
 * which says how far each company has got.
 */
export function MonitorFiguresNothingAdded() {
  const t = useTranslations(MONITOR_FIGURES_MESSAGES);
  return (
    <EmptyState
      title={t('totals.empty.title')}
      action={
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <Link href={ROUTES.MONITOR_PROGRESS}>{t('empty.firstUse.action')}</Link>
        </Button>
      }
    >
      {t('totals.empty.body')}
    </EmptyState>
  );
}
