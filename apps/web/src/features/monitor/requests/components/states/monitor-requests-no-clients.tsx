'use client';

import { Button, BUTTON_VARIANT, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';

/**
 * S-46 before any client granted access: an ask would name nobody, so it is not offered, and the step is the roster,
 * where access is asked for.
 */
export function MonitorRequestsNoClients() {
  const t = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.empty.noClients`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
          <Link href={ROUTES.MONITOR_CLIENTS}>{t('action')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
