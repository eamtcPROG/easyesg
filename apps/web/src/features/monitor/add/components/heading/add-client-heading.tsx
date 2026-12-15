import { Breadcrumb, PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import { ADD_CLIENT_MESSAGES } from '../shared/add-client-messages';

/**
 * S-45's heading (task 245.3): *Clients / Add a client* above the title, the arrow back and the lede — S-44 its one way
 * back, as S-41's is S-40. Read by the section and by the loading state, so nothing moves when the form arrives.
 */
export async function AddClientHeading() {
  const [t, tRoster, tChrome] = await Promise.all([
    getTranslations(ADD_CLIENT_MESSAGES),
    getTranslations(MONITOR_ROSTER_MESSAGES),
    getTranslations('chrome.breadcrumb'),
  ]);
  return (
    <PageHeading
      breadcrumb={
        <Breadcrumb
          label={tChrome('label')}
          trail={[{ href: ROUTES.MONITOR_CLIENTS, label: tRoster('title') }]}
          current={t('title')}
          linkComponent={Link}
        />
      }
      back={{ href: ROUTES.MONITOR_CLIENTS, label: t('back') }}
      linkComponent={Link}
      title={t('title')}
      summary={t('lede')}
    />
  );
}
