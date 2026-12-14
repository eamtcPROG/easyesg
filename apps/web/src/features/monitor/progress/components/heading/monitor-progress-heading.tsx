import { getTranslations } from 'next-intl/server';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';

/** S-47's heading (task 250.1): the title and the lede, above whichever arm the section draws. */
export async function MonitorProgressHeading() {
  const t = await getTranslations(MONITOR_PROGRESS_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
    </hgroup>
  );
}
