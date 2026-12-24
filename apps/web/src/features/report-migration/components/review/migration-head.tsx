import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MigrationWords } from '../../tools/migration-words';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import styles from '../shared/migration.module.css';

/** What happened, in the page's name and one sentence: which report, when and by whom (task 291). The versions follow. */
export function MigrationHead({ words }: { readonly words: MigrationWords }) {
  const t = useTranslations(MIGRATION_MESSAGES);
  return (
    <div className={styles.head}>
      <span className={styles.headIcon} aria-hidden="true">
        <RefreshCw />
      </span>
      <div className={styles.headWords}>
        <h1 className={`t-heading-2 ${styles.title}`}>{t('heading')}</h1>
        <p className={styles.lede}>{t('moved', words)}</p>
      </div>
    </div>
  );
}
