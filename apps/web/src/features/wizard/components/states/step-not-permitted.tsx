import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { StandInScreen } from '@/shared/stand-in-screen';
import { WIZARD_MESSAGES } from '../shared/wizard-messages';

/**
 * S-07 for a report that is not this organization's to read (§8.1's *error — permission*), in place of the whole shell,
 * so `StandInScreen` brings its heading and its `<main>` (UX-99).
 */
export async function StepNotPermitted() {
  const t = await getTranslations(WIZARD_MESSAGES);
  return (
    <StandInScreen title={t('title')}>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('forbidden.title')} action={null}>
        {t('forbidden.body')}
      </Callout>
    </StandInScreen>
  );
}
