import type { Report } from '@easyesg/contracts';
import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { periodRoute } from '@/lib/routes';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';

/** A put-back refused because the period was locked since the move: reopening it on S-14 comes first, so the way there. */
export function MigrationLocked({ report }: { readonly report: Report }) {
  const t = useTranslations(`${MIGRATION_MESSAGES}.outcome.locked`);
  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={t('title')}
      action={
        <TextLink asChild>
          <Link href={periodRoute({ entityId: report.subject.reportingEntityId, periodId: report.reportingPeriodId })}>
            {t('action')}
          </Link>
        </TextLink>
      }
    >
      {t('body')}
    </Callout>
  );
}
