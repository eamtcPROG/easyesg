import { getTranslations } from 'next-intl/server';
import { MONITOR_FIGURES_MESSAGES } from '../shared/monitor-figures-messages';
import styles from '../shared/monitor-figures.module.css';

/** S-48's heading (task 250.2): the title and the lede, above whichever arm the section draws. */
export async function MonitorFiguresHeading() {
  const t = await getTranslations(MONITOR_FIGURES_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
    </hgroup>
  );
}
