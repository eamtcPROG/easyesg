import type { ClientReportRequest } from '@easyesg/contracts';
import { getFormatter, getTranslations } from 'next-intl/server';
import { calendarDay } from '@/lib/legal-date';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';
import { MonitorRequestActions } from './monitor-request-actions';

/**
 * One open report request on a granted monitor's entry (task 247.2; FR-222; `architecture.md` §12.5.6's task-247 row
 * (4)): the year and scope asked, the day it is due in Chișinău, and either *awaiting your answer* or the report named
 * — the one the organization can follow as it is filled in. Its control names a report, or ends the naming.
 */
export async function MonitorRequestItem({
  request,
  monitorName,
}: {
  readonly request: ClientReportRequest;
  readonly monitorName: string;
}) {
  const [t, format] = await Promise.all([getTranslations(`${MONITOR_ACCESS_MESSAGES}.requests`), getFormatter()]);
  const year = String(request.fiscalYear);
  const scope = t(`scope.${request.scope}`);

  return (
    <li className={styles.requestItem}>
      <div className={styles.requestFacts}>
        <p className="t-body">{t('asked', { year, scope })}</p>
        <p className={`t-caption ${styles.muted}`}>
          {t('due', { date: format.dateTime(calendarDay(request.dueDate), 'calendar') })}
        </p>
        <p className="t-body">
          {request.namedReport === null
            ? t('awaiting')
            : t('named', {
                entity: request.namedReport.entityName,
                year: String(request.namedReport.fiscalYear),
                scope: t(`scope.${request.namedReport.scope}`),
              })}
        </p>
      </div>
      <MonitorRequestActions
        requestId={request.id}
        named={request.namedReport !== null}
        label={t('menu', { monitor: monitorName, year })}
      />
    </li>
  );
}
