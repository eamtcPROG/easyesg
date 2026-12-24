import { ArrowRight, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { MigrationWords } from '../../tools/migration-words';
import { MIGRATION_MESSAGES } from '../shared/migration-messages';
import styles from '../shared/migration.module.css';

/**
 * The two versions side by side, before the move and now, over what the move did not touch (task 291). **A list of two
 * terms**, so each version is read with the words that say which it is; the arrow between them is for the eye.
 */
export function MigrationVersions({ words }: { readonly words: MigrationWords }) {
  const t = useTranslations(MIGRATION_MESSAGES);
  return (
    <div className={styles.versionsBlock}>
      <dl className={styles.versions}>
        <div className={styles.version}>
          <dt className={styles.versionTerm}>{t('versions.before')}</dt>
          <dd className={styles.versionName}>{words.from}</dd>
        </div>
        <div className={styles.version} data-now>
          <dt className={styles.versionTerm}>{t('versions.now')}</dt>
          <dd className={styles.versionName}>
            {words.to}
            <ArrowRight className={styles.versionArrow} aria-hidden="true" />
          </dd>
        </div>
      </dl>
      <p className={styles.answersKept}>
        <span className={styles.answersKeptMark} aria-hidden="true">
          <Check />
        </span>
        {t('answersKept')}
      </p>
    </div>
  );
}
