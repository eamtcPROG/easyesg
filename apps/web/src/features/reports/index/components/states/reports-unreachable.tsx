import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';

/** S-06 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function ReportsUnreachable() {
  const t = await getTranslations(`${REPORTS_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
