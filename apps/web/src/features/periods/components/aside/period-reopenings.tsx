'use client';

import type { PeriodReopening } from '@easyesg/contracts';
import { RecordAsideSection } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { PERIODS_MESSAGES } from '../shared/periods-messages';
import styles from '../shared/periods.module.css';

/**
 * Each time the period was reopened, with the reason given (FR-22). **On the record rather than behind a disclosure**:
 * UX-72 requires an amendment to look like an amendment, and one that has to be opened to be seen is one a reader can
 * miss — so *never reopened* is said too, instead of the section going missing.
 */
export function PeriodReopenings({ reopenings }: { readonly reopenings: readonly PeriodReopening[] }) {
  const t = useTranslations(`${PERIODS_MESSAGES}.amendments`);
  const format = useFormatter();

  return (
    <RecordAsideSection id="period-reopenings" heading={t('title')}>
      {reopenings.length === 0 ? (
        <p>{t('none')}</p>
      ) : (
        <ul className={styles.amendments}>
          {reopenings.map((entry) => (
            <li key={entry.id} className={styles.amendment}>
              <p className={styles.amendmentMoment}>
                {t('entry', { at: format.dateTime(new Date(entry.reopenedAt), 'stamp') })}
              </p>
              <p>{entry.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </RecordAsideSection>
  );
}
