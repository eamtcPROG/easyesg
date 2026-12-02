import { EmptyState, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { SUPPORT_GRANTS_MESSAGES } from '../shared/support-grants-messages';

/** *Support access* before any grant (task 238): what the region will hold, and the way to write to support. */
export async function NoSupportGrants() {
  const t = await getTranslations(`${SUPPORT_GRANTS_MESSAGES}.empty`);
  return (
    <EmptyState
      title={t('title')}
      action={
        <TextLink asChild>
          <Link href={ROUTES.HELP_CONTACT}>{t('action')}</Link>
        </TextLink>
      }
    >
      {t('body')}
    </EmptyState>
  );
}
