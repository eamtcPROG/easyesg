import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { BOARD_MESSAGES } from '../shared/board-messages';

/** S-42 for a firm's staff member (§8.1's *error — permission*): the board is the Administrator's alone (182/144). */
export async function BoardNotPermitted() {
  const t = await getTranslations(`${BOARD_MESSAGES}.error.permission`);
  return (
    <Callout intent={CALLOUT_INTENT.WARNING} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
