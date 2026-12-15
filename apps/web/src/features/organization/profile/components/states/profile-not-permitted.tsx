import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/** S-15 for anyone but the Organization Administrator (§8.1's *error — permission*), with the way back to their home. */
export async function ProfileNotPermitted() {
  const t = await getTranslations(`${PROFILE_MESSAGES}.error.permission`);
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
