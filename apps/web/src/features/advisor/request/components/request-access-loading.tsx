import { Breadcrumb, PageHeading, Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { REQUEST_ACCESS_MESSAGES } from './request-access-messages';
import styles from './request-access.module.css';
import { ROSTER_MESSAGES } from '../../shared/roster-messages';

/**
 * S-41's **loading — initial** (§8.1; task 118.1), while the client counter is read. **Its own because S-40's would draw
 * otherwise**: `clients/loading.tsx` wraps every route beneath it, and the roster's heading over this form is the trap
 * `apps/web/CLAUDE.md` names for a route under an index. The heading is the real one, so nothing moves.
 */
export async function RequestAccessLoading() {
  const [t, tRoster, tChrome] = await Promise.all([
    getTranslations(REQUEST_ACCESS_MESSAGES),
    getTranslations(ROSTER_MESSAGES),
    getTranslations('chrome.breadcrumb'),
  ]);
  return (
    <div className={styles.column}>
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
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
