import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';

/**
 * S-40 for an organization that is no firm: a company's member who typed the address learns the roster is a firm's, not
 * that they lack a role.
 */
export async function RosterNotFirm() {
  const t = await getTranslations(`${ROSTER_MESSAGES}.error.notFirm`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
