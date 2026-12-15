import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PROFILE_MESSAGES } from '../shared/profile-messages';

/** S-15 while its read failed (§8.1's *error — recoverable*). */
export async function ProfileUnreachable() {
  const t = await getTranslations(`${PROFILE_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={t('action')}>
      {t('body')}
    </Callout>
  );
}
