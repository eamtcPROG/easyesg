import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MonitorProgressHeading } from '../heading/monitor-progress-heading';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';

/**
 * S-47's **loading — initial** (§8.1, UX-90), S-46's shape: the whole body waits on one read, so the real heading and a
 * status line. No `activateRequestLocale` — a `loading.tsx` receives no props, and `[locale]` is dynamic.
 */
export async function MonitorProgressLoading() {
  const t = await getTranslations(MONITOR_PROGRESS_MESSAGES);
  return (
    <div className={styles.screen}>
      <MonitorProgressHeading />
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
