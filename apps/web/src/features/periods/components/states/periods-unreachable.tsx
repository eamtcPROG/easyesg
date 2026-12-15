import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PERIODS_MESSAGES } from '../shared/periods-messages';

/** S-14 while its read failed (§8.1's *error — recoverable*) — at each of its three addresses, `PeriodsNotPermitted`'s reason. */
export async function PeriodsUnreachable() {
  const t = await getTranslations(`${PERIODS_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={t('action')}>
      {t('body')}
    </Callout>
  );
}
