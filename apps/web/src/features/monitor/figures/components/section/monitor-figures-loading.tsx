import { Panel, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MonitorFiguresHeading } from '../heading/monitor-figures-heading';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';

/**
 * S-48's **loading — initial** (§8.1, UX-90), S-46's shape: the whole body waits on one read, so the real heading and a
 * status line. No `activateRequestLocale` — a `loading.tsx` receives no props, and `[locale]` is dynamic.
 */
export async function MonitorFiguresLoading() {
  const t = await getTranslations(MONITOR_FIGURES_MESSAGES);
  return (
    <div className={styles.screen}>
      <MonitorFiguresHeading />
      <Panel>
        <p className="t-body" role="status">
          <Spinner /> {t('loading')}
        </p>
      </Panel>
    </div>
  );
}
