import { RecordCard, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';

/**
 * S-14's record's **loading — initial** (§8.1, UX-90; task 137), on S-16's precedent: the whole body waits on the
 * section's read. The year is the read's, so the heading here is the screen's name.
 */
export async function PeriodRecordLoading() {
  const t = await getTranslations(PERIODS_MESSAGES);
  return (
    <div className={styles.screen} data-sunken-ground>
      <RecordCard title={t('title')}>
        <p className="t-body" role="status">
          <Spinner /> {t('record.loading')}
        </p>
      </RecordCard>
    </div>
  );
}
