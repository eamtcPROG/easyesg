import { EmptyState, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';

/**
 * *Monitoring access* before any monitoring organization asked (task 246.2): what one is, that it cannot add itself
 * (D-17) and that nothing is shared until the organization grants. The request is the monitor's to make, so the one
 * action here is support's, *Support access*'s own — the way to ask about it.
 */
export async function NoMonitorAccess() {
  const t = await getTranslations(`${MONITOR_ACCESS_MESSAGES}.empty`);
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
