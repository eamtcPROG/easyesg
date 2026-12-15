import { useTranslations } from 'next-intl';
import { MIGRATION_MESSAGES } from './migration-messages';
import styles from './migration.module.css';

/**
 * S-49's name over a state drawn in the review's place, whose card carries the page's `<h1>` while it stands (UX-99). In
 * this leaf because both of those states draw it — nothing to decide, and decided.
 */
export function MigrationHeading() {
  const t = useTranslations(MIGRATION_MESSAGES);
  return <h1 className={`t-heading-2 ${styles.title}`}>{t('title')}</h1>;
}
