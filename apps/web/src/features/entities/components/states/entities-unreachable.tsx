import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';

/** S-13's list while its read failed (§8.1's *error — recoverable*). A record's failed read is `EntityNotFound`, which says why. */
export async function EntitiesUnreachable() {
  const t = await getTranslations(`${ENTITIES_MESSAGES}.error.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={t('action')}>
      {t('body')}
    </Callout>
  );
}
