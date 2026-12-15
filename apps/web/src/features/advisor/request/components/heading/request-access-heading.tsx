import { Breadcrumb, PageHeading } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import { REQUEST_ACCESS_MESSAGES } from '../shared/request-access-messages';

/**
 * S-41's heading (task 118.1): *Client roster / Request access* above the title, the arrow back and the lede — S-40 its
 * one way back (`design_spec.md` S-41). Read by the section and by the loading state, so nothing moves when the form
 * arrives.
 */
export async function RequestAccessHeading() {
  const [t, tRoster, tChrome] = await Promise.all([
    getTranslations(REQUEST_ACCESS_MESSAGES),
    getTranslations(ROSTER_MESSAGES),
    getTranslations('chrome.breadcrumb'),
  ]);
  return (
    <PageHeading
      breadcrumb={
        <Breadcrumb
          label={tChrome('label')}
          trail={[{ href: ROUTES.CLIENTS, label: tRoster('title') }]}
          current={t('title')}
          linkComponent={Link}
        />
      }
      back={{ href: ROUTES.CLIENTS, label: t('back') }}
      linkComponent={Link}
      title={t('title')}
      summary={t('lede')}
    />
  );
}
