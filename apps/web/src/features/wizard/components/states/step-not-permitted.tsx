import { Callout, CALLOUT_INTENT, FocusColumn } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { WIZARD_MESSAGES } from '../shared/wizard-messages';

/**
 * S-07 for a report that is not this organization's to read (§8.1's *error — permission*), in place of the whole shell,
 * so `FocusColumn` brings the page's `<main>` (UX-99).
 */
export async function StepNotPermitted() {
  const t = await getTranslations(`${WIZARD_MESSAGES}.forbidden`);
  return (
    <FocusColumn>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
        {t('body')}
      </Callout>
    </FocusColumn>
  );
}
