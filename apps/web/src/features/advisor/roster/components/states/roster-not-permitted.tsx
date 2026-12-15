import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';

/** S-40 for a firm's staff member (§8.1's *error — permission*): the roster is the Administrator's alone (182/144). */
export async function RosterNotPermitted() {
  const t = await getTranslations(`${ROSTER_MESSAGES}.error.permission`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
