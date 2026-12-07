import { getTranslations } from 'next-intl/server';
import { readMonitoringAccess, readReportOpenings } from '@/server/data/monitoring-access';
import type { AccessView } from '../../../tools/access';
import { NOTICE_REGION } from '../../../tools/access-state';
import { MONITORING_OPENINGS_PER_PAGE } from '../../../tools/monitoring-access';
import { AccessNotice } from '../../shared/access-notice';
import { MonitorDialogs } from '../dialogs/monitor-dialogs';
import { MonitorAccessList } from '../list/monitor-access-list';
import { ReportOpenings } from '../openings/report-openings';
import { ReportOpeningsPager } from '../openings/report-openings-pager';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import { MonitorAccessUnavailable } from '../states/monitor-access-unavailable';
import { NoMonitorAccess } from '../states/no-monitor-access';
import styles from '../../styles/access.module.css';

/**
 * S-16's *Monitoring access* (task 246.2; FR-218 … FR-220; `architecture.md` §12.5.6's task-246 row (3)) — every
 * monitoring organization that asked to follow the organization's reporting or may, below *Advisor access*: a waiting
 * request to answer, granted access with the report it may read, its last day and the officers able to open it, a
 * decline with its reason; then the record of who opened the report, a page at a time.
 *
 * **A region of its own, under its own boundary**, as *Advisor access* is. **The entries and the record are read in
 * parallel and fail apart**: either one's failure is its own partial state. The record is drawn wherever it holds an
 * opening or a monitor is listed — an organization nobody has asked shows the first-use state alone.
 */
export async function MonitorAccessSection({ view }: { readonly view: AccessView }) {
  const [entries, openings, t] = await Promise.all([
    readMonitoringAccess(),
    readReportOpenings({ page: view.openings, pageSize: MONITORING_OPENINGS_PER_PAGE }),
    getTranslations(MONITOR_ACCESS_MESSAGES),
  ]);
  // Nobody asked and nobody opened anything: the first-use state says all there is.
  const recordEmpty = entries !== null && entries.length === 0 && openings !== null && openings.total === 0;

  return (
    <section className={styles.support} aria-labelledby="monitor-access-heading">
      <hgroup>
        <h2 id="monitor-access-heading" className="t-heading-2">
          {t('heading')}
        </h2>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      <AccessNotice region={NOTICE_REGION.MONITOR} />
      {entries === null ? (
        <MonitorAccessUnavailable title={t('unavailable.region.title')} body={t('unavailable.region.body')} />
      ) : entries.length === 0 ? (
        <NoMonitorAccess />
      ) : (
        <MonitorAccessList entries={entries} />
      )}
      {recordEmpty ? null : (
        <div>
          <h3 className="t-heading-3">{t('openings.heading')}</h3>
          {openings === null ? (
            <MonitorAccessUnavailable title={t('unavailable.openings.title')} body={t('unavailable.openings.body')} />
          ) : openings.items.length === 0 ? (
            <p className={`t-body ${styles.lede}`}>{t('openings.none')}</p>
          ) : (
            <>
              <ReportOpenings openings={openings.items} />
              {openings.total > MONITORING_OPENINGS_PER_PAGE ? (
                <ReportOpeningsPager view={view} total={openings.total} />
              ) : null}
            </>
          )}
        </div>
      )}
      <MonitorDialogs entries={entries ?? []} />
    </section>
  );
}
