import { getTranslations } from 'next-intl/server';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import styles from '../shared/monitor-requests.module.css';

/** S-46's heading (task 247.2): the title and the lede, above whichever arm the section draws. */
export async function MonitorRequestsHeading() {
  const t = await getTranslations(MONITOR_REQUESTS_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
    </hgroup>
  );
}
