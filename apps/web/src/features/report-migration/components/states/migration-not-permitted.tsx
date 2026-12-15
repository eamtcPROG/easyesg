import { Callout, CALLOUT_INTENT, FocusColumn, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';

/**
 * S-49 for a member whose decision it is not (§8.1's *error — permission*): it is the Organization Administrator's
 * (182/43). In place of the whole screen, so `FocusColumn` brings the page's `<main>` (UX-99).
 */
export async function MigrationNotPermitted() {
  const t = await getTranslations(`${MIGRATION_MESSAGES}.permission`);
  return (
    <FocusColumn>
      <Callout
        intent={CALLOUT_INTENT.WARNING}
        title={t('title')}
        action={
          <TextLink asChild>
            <Link href={ROUTES.REPORTS}>{t('action')}</Link>
          </TextLink>
        }
      >
        {t('body')}
      </Callout>
    </FocusColumn>
  );
}
