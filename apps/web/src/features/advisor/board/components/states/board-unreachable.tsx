import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { BOARD_MESSAGES } from '../shared/board-messages';

/** S-42 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. */
export async function BoardUnreachable() {
  const t = await getTranslations(`${BOARD_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
