import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';

/** A decision no answer came back for: the body says to decide again, which the two actions beneath it are. */
export function MigrationUnanswered() {
  const t = useTranslations(`${MIGRATION_MESSAGES}.outcome.unreachable`);
  return (
    <Callout intent={CALLOUT_INTENT.ERROR} title={t('title')} action={null}>
      {t('body')}
    </Callout>
  );
}
