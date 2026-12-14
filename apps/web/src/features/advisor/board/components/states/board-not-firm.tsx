import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { BOARD_MESSAGES } from '../shared/board-messages';

/**
 * S-42 for an organization that is no firm: a company's member who typed the address learns the board is a firm's, not
 * that they lack a role.
 */
export async function BoardNotFirm() {
  const t = await getTranslations(`${BOARD_MESSAGES}.error.notFirm`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
