import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ACCESS_MESSAGES } from '../shared/access-messages';

/** S-16 while its list's read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function AccessUnreachable() {
  const t = await getTranslations(`${ACCESS_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
