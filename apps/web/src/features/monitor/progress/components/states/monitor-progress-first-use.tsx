'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';

/** S-47 with no open request (§8.1's *empty — first use*): progress is a request's, so the step is S-46, where one is made. */
export function MonitorProgressFirstUse() {
  const t = useTranslations(`${MONITOR_PROGRESS_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <Link href={ROUTES.MONITOR_REQUESTS}>{t('action')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
