import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { ACCESS_MESSAGES } from '../shared/access-messages';
import styles from '../styles/access.module.css';

/**
 * S-16's heading: the title and the lede over every arm, and at the row's end whatever the section has to state beside
 * them — the seat counter once the list is read, and nothing for a refused or failed read, which has no count.
 */
export async function AccessHeading({ children }: { readonly children: ReactNode }) {
  const t = await getTranslations(ACCESS_MESSAGES);
  return (
    <div className={styles.header}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      {children}
    </div>
  );
}
