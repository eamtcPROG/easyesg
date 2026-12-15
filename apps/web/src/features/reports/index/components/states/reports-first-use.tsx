'use client';

import type { AccountMembership } from '@easyesg/contracts';
import { Button, EmptyState } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { mayWrite } from '@/lib/membership';
import { ROUTES } from '@/lib/routes';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';

/**
 * S-06 before any report (§8.1's *empty — first use*). §4.6: an Index "always has an empty state that teaches", and
 * teaching here means saying what a report IS — one entity, one period — because that is the sentence the artboard's own
 * empty state leads with, and a member who has just been invited has no reason to know it. **The step that starts one is
 * a writer's**, as the filter row's *new report* is (FR-25).
 */
export function ReportsFirstUse({ membership }: { readonly membership: AccountMembership | null }) {
  const t = useTranslations(`${REPORTS_MESSAGES}.empty.firstUse`);
  return (
    <EmptyState
      title={t('title')}
      action={
        mayWrite(membership) ? (
          <Button asChild>
            <Link href={ROUTES.REPORT_NEW}>{t('action')}</Link>
          </Button>
        ) : null
      }
    >
      {t('body')}
    </EmptyState>
  );
}
