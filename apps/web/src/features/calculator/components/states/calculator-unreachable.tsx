import { Callout, CALLOUT_INTENT, FocusColumn } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';

/**
 * S-09 while its read failed, or with no session left to save under (§8.1's *error — recoverable*): the body is the
 * remedy. In place of the whole shell, so `FocusColumn` brings the page's `<main>` (UX-99).
 */
export async function CalculatorUnreachable() {
  const t = await getTranslations(`${CALCULATOR_MESSAGES}.unreachable`);
  return (
    <FocusColumn>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
        {t('body')}
      </Callout>
    </FocusColumn>
  );
}
