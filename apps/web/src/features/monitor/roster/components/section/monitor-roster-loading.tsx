import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_ROSTER_MESSAGES } from '../../../shared/monitor-roster-messages';
import styles from '../shared/monitor-roster.module.css';

/**
 * S-44's **loading — initial** (§8.1, UX-90), S-40's shape: the whole body waits on one read, so the real title and a
 * status line — no lede, which is the reader's role's and so part of what is read. No `activateRequestLocale`: a
 * `loading.tsx` receives no props, and `[locale]` is dynamic.
 */
export async function MonitorRosterLoading() {
  const t = await getTranslations(MONITOR_ROSTER_MESSAGES);
  return (
    <div className={styles.screen}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      </hgroup>
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
