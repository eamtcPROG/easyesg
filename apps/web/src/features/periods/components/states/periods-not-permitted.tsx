import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/**
 * S-14 for an account the api refuses its read (§8.1's *error — permission*), with the way back to its home — the list's
 * address, the create form's and a record's alike, since the refusal is the same one.
 */
export async function PeriodsNotPermitted() {
  const t = await getTranslations(`${PERIODS_MESSAGES}.error.permission`);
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
