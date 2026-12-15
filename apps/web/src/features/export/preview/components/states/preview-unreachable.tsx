import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PREVIEW_MESSAGES } from '../shared/preview-messages';

/** S-10 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function PreviewUnreachable() {
  const t = await getTranslations(`${PREVIEW_MESSAGES}.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
