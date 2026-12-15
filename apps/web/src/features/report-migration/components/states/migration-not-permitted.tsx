import { Callout, CALLOUT_INTENT, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { StandInScreen } from '@/shared/stand-in-screen';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';

/**
 * S-49 for a member whose decision it is not (§8.1's *error — permission*): it is the Organization Administrator's
 * (182/43). In place of the whole screen, so `StandInScreen` brings its heading and its `<main>` (UX-99).
 */
export async function MigrationNotPermitted() {
  const t = await getTranslations(MIGRATION_MESSAGES);
  return (
    <StandInScreen title={t('title')}>
      <Callout
        intent={CALLOUT_INTENT.WARNING}
        title={t('permission.title')}
        action={
          <TextLink asChild>
            <Link href={ROUTES.REPORTS}>{t('permission.action')}</Link>
          </TextLink>
        }
      >
        {t('permission.body')}
      </Callout>
    </StandInScreen>
  );
}
