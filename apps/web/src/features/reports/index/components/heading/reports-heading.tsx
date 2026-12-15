import { getTranslations } from 'next-intl/server';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import styles from '../shared/reports.module.css';

/**
 * S-06's heading: the title and the lede — the section's and the loading state's, so nothing moves on arrival. **It
 * carries no action** since *new report* moved to the filter row (project owner, 30 Sep 2026), and no trail and no arrow
 * either: S-06 is a section's own address, with nothing a level above it but the workspace tier, as S-13's Index is.
 */
export async function ReportsHeading() {
  const t = await getTranslations(REPORTS_MESSAGES);
  return (
    <hgroup>
      <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
      <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
    </hgroup>
  );
}
