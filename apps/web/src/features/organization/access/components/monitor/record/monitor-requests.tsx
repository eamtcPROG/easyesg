import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { BADGE_TONE, Badge, RecordSection } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';
import { MonitorRequestItem } from './monitor-request-item';

/**
 * The organization's open report requests (task 247.2; FR-222), how many beside the heading. Until a report is named,
 * granted access opens nothing (`architecture.md` §12.5.6's task-246 row (3), task-247 row (4)), which an empty list
 * says too.
 */
export async function MonitorRequests({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const t = await getTranslations(`${MONITOR_ACCESS_MESSAGES}.requests`);
  const count = entry.requests.length;

  return (
    <RecordSection
      id="report-requests"
      heading={
        <span className={styles.countedHeading}>
          {t('heading')}
          {/* The list says the same number to a screen reader, so the figure here is for the eye. */}
          {count === 0 ? null : <Badge tone={BADGE_TONE.PLAIN} count={count} />}
        </span>
      }
      description={t('description')}
    >
      {count === 0 ? (
        <p className={styles.note}>{t('none')}</p>
      ) : (
        <ul className={`${styles.rows} ${styles.requests}`}>
          {entry.requests.map((request) => (
            <MonitorRequestItem key={request.id} request={request} />
          ))}
        </ul>
      )}
    </RecordSection>
  );
}
