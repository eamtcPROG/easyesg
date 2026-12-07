import { Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';

/** *Monitoring access* while its reads are under way (task 246.2) — the heading stands, so nothing moves on arrival. */
export async function MonitorAccessLoading() {
  const t = await getTranslations(MONITOR_ACCESS_MESSAGES);
  return (
    <section className={styles.support} aria-labelledby="monitor-access-heading">
      <h2 id="monitor-access-heading" className="t-heading-2">
        {t('heading')}
      </h2>
      <p className="t-body" role="status">
        <Spinner /> {t('loading')}
      </p>
    </section>
  );
}
