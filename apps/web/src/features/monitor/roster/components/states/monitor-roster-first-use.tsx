'use client';

import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';

/** The Administrator's roster before any client (§8.1's *empty — first use*), with the one step that starts it. */
export function MonitorRosterFirstUse() {
  const t = useTranslations(`${MONITOR_ROSTER_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild>
          <Link href={ROUTES.MONITOR_CLIENT_ADD}>{t('action')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
