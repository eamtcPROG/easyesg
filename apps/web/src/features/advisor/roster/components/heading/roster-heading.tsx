import { getTranslations } from 'next-intl/server';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import styles from '../shared/roster.module.css';

/** S-40's heading (task 118.1): the title and the lede — the section's and the loading state's, so nothing moves on arrival. */
export async function RosterHeading() {
  const t = await getTranslations(ROSTER_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
    </hgroup>
  );
}
