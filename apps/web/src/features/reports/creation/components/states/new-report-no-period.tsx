import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PERIODS_FROM } from '@/lib/periods-from';
import { entityPeriodsRoute } from '@/lib/routes';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';

/**
 * S-39's period decision with nothing to choose: the entity has no open period without a report, and the way on is to
 * open one. **The link says where it came from**, so S-14's arrow returns here with the entity still chosen.
 */
export async function NewReportNoPeriod({ entityId }: { readonly entityId: string }) {
  const t = await getTranslations(`${REPORT_CREATION_MESSAGES}.period`);
  return (
    <Callout
      intent={CALLOUT_INTENT.ATTENTION}
      title={t('noneTitle')}
      action={
        <TextLink asChild>
          <Link href={entityPeriodsRoute(entityId, PERIODS_FROM.NEW_REPORT)}>{t('noneAction')}</Link>
        </TextLink>
      }
    >
      {t('noneBody')}
    </Callout>
  );
}
