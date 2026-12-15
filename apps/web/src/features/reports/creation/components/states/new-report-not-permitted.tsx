import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';

/** S-39 for an account the api refuses its reads (§8.1's *error — permission*), with the way back to its home. */
export async function NewReportNotPermitted() {
  const t = await getTranslations(`${REPORT_CREATION_MESSAGES}.permission`);
  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={t('title')}
      action={
        <TextLink asChild>
          <Link href={ROUTES.HOME}>{t('action')}</Link>
        </TextLink>
      }
    >
      {t('body')}
    </Callout>
  );
}
