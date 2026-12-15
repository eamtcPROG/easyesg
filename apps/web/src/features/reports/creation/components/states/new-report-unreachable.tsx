import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';

/** S-39 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function NewReportUnreachable() {
  const t = await getTranslations(`${REPORT_CREATION_MESSAGES}.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
