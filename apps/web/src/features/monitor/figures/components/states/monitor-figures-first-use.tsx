'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';

/**
 * S-48 before any client named a report (§8.1's *empty — first use*): no figure is shared until one does, so the step is
 * S-47, which says who has been asked and how far each has got.
 */
export function MonitorFiguresFirstUse() {
  const t = useTranslations(`${MONITOR_FIGURES_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <Link href={ROUTES.MONITOR_PROGRESS}>{t('action')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
