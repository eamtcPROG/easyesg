'use client';

import type { CategoryPreferences } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/notices.module.css';
import { NoticeMark } from './notice-mark';
import { NoticeRow } from './notice-row';
import { NoticeTable } from './notice-table';

/**
 * The notices nobody may switch off, and why (UX-65, FR-163; task 289). **The reason is said once, over the grid**: it is
 * the same for each of them, and said on every row it was seven copies of one sentence between the reader and the rows.
 */
export function AlwaysSent({ categories }: { readonly categories: readonly CategoryPreferences[] }) {
  const t = useTranslations(`${PROFILE_MESSAGES}.notifications`);

  return (
    <div className={styles.always}>
      <div>
        <h3 className={styles.alwaysHeading}>{t('always.heading')}</h3>
        <p className={styles.reason}>{t('always.reason')}</p>
      </div>
      <NoticeTable caption={t('always.caption')} column={t('always.column')}>
        {categories.map((category) => (
          <NoticeRow
            key={category.categoryKey}
            name={category.categoryName ?? t('unnamed')}
            cell={(channel) => <NoticeMark sent={category.channels.some((offered) => offered.channel === channel)} />}
          />
        ))}
      </NoticeTable>
    </div>
  );
}
