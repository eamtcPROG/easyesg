import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';

/** S-06 for an account the api refuses the list (§8.1's *error — permission*), with the way back to its home. */
export async function ReportsNotPermitted() {
  const t = await getTranslations(`${REPORTS_MESSAGES}.error.permission`);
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
