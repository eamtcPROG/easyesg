import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';

/**
 * S-39's entity decision with nothing to choose: the organization has no active reporting entity, and the way on is to
 * add one. Three parts, which §11.5 requires of everything in Feedback — what happened, the consequence, the way out.
 */
export async function NewReportNoEntity() {
  const t = await getTranslations(`${REPORT_CREATION_MESSAGES}.entity`);
  return (
    <Callout
      intent={CALLOUT_INTENT.ATTENTION}
      title={t('noneTitle')}
      action={
        <TextLink asChild>
          <Link href={ROUTES.ENTITY_NEW}>{t('noneAction')}</Link>
        </TextLink>
      }
    >
      {t('noneBody')}
    </Callout>
  );
}
