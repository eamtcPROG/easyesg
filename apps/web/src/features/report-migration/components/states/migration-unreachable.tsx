import { Callout, CALLOUT_INTENT, FocusColumn } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';

/**
 * S-49 while its read failed (§8.1's *error — recoverable*): the body says to reload, the whole of the remedy. In place
 * of the whole screen, so `FocusColumn` brings the page's `<main>` (UX-99).
 */
export async function MigrationUnreachable() {
  const t = await getTranslations(`${MIGRATION_MESSAGES}.unreachable`);
  return (
    <FocusColumn>
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
        {t('body')}
      </Callout>
    </FocusColumn>
  );
}
