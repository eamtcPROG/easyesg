import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';

/** S-40 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function RosterUnreachable() {
  const t = await getTranslations(`${ROSTER_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
