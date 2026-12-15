import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { StandInScreen } from '@/shared/stand-in-screen';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';

/**
 * S-09 while its read failed, or with no session left to save under (§8.1's *error — recoverable*): the body is the
 * remedy. In place of the whole shell, so `StandInScreen` brings its heading and its `<main>` (UX-99).
 */
export async function CalculatorUnreachable() {
  const t = await getTranslations(CALCULATOR_MESSAGES);
  return (
    <StandInScreen title={t('title')}>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('unreachable.title')} action={null}>
        {t('unreachable.body')}
      </Callout>
    </StandInScreen>
  );
}
