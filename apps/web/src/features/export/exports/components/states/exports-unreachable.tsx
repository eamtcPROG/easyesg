import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';

/** S-11 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function ExportsUnreachable() {
  const t = await getTranslations(`${EXPORTS_MESSAGES}.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
