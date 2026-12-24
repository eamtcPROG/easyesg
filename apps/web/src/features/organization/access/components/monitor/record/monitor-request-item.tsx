import type { ClientReportRequest } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { calendarDay } from '@/lib/legal-date';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';
import { MonitorRequestActions } from './monitor-request-actions';

/**
 * One open report request (task 247.2; FR-222; `architecture.md` §12.5.6's task-247 row (4)): the year and scope asked
 * and the day it is due in Chișinău, then either that it waits for an answer or the report named — the one the
 * organization can follow as it is filled in. Its control names a report, or ends the naming.
 */
export async function MonitorRequestItem({ request }: { readonly request: ClientReportRequest }) {
  const [t, format] = await Promise.all([getTranslations(`${MONITOR_ACCESS_MESSAGES}.requests`), getFormatter()]);
  const year = String(request.fiscalYear);

  return (
    <li className={`${styles.row} ${styles.request}`}>
      <span className={styles.lines}>
        <span className={styles.rowName}>{t('asked', { year, scope: t(`scope.${request.scope}`) })}</span>
        <span className={styles.sub}>
          {t('due', { date: format.dateTime(calendarDay(request.dueDate), 'calendar') })}
        </span>
      </span>
      <span className={styles.lines}>
        {request.namedReport === null ? (
          <span>
            <StatusChip meaning={STATUS_MEANING.WAITING}>{t('awaiting')}</StatusChip>
          </span>
        ) : (
          <>
            <span className={styles.sub}>{t('named')}</span>
            <span>
              {t('namedReport', {
                entity: request.namedReport.entityName,
                year: String(request.namedReport.fiscalYear),
                scope: t(`scope.${request.namedReport.scope}`),
              })}
            </span>
          </>
        )}
      </span>
      <MonitorRequestActions requestId={request.id} named={request.namedReport !== null} year={year} />
    </li>
  );
}
