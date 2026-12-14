'use client';

import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';

/** S-40 before any client (§8.1's *empty — first use*), with the one step that starts the roster. */
export function RosterFirstUse() {
  const t = useTranslations(`${ROSTER_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <Button asChild>
          <Link href={ROUTES.CLIENT_REQUEST}>{t('action')}</Link>
        </Button>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
