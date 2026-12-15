import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { WIZARD_MESSAGES } from '../shared/wizard-messages';

/** S-07 while its read failed, or with no session left to save under (§8.1's *error — recoverable*): the body is the remedy. */
export async function StepUnreachable() {
  const t = await getTranslations(`${WIZARD_MESSAGES}.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
