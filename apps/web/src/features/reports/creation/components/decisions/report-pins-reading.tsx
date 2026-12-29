import { Skeleton } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { REPORT_CREATION_MESSAGES } from '../shared/report-creation-messages';
import styles from '../shared/report-creation.module.css';

/**
 * The two versions while they are read: their words where they will stand, and a bar for each number — the same two rows,
 * so nothing in the card moves when the numbers arrive (UX-115).
 */
export function ReportPinsReading() {
  const t = useTranslations(`${REPORT_CREATION_MESSAGES}.pins`);
  return (
    <div className={styles.pinsReading} aria-busy="true">
      {[t('template'), t('taxonomy')].map((label) => (
        <div key={label} className={styles.pinReading}>
          <span>{label}</span>
          <Skeleton className={styles.pinBar} />
        </div>
      ))}
    </div>
  );
}
