import { getTranslations } from 'next-intl/server';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';
import styles from '../styles/entities.module.css';

/**
 * S-13's list's heading: the title and the lede, over every arm — and over a record's two arms with no entity to show.
 * It carries no action: *add an entity* ends the filter row.
 */
export async function EntitiesHeading() {
  const t = await getTranslations(ENTITIES_MESSAGES);
  return (
    <header className={styles.header}>
      <div>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </div>
    </header>
  );
}
