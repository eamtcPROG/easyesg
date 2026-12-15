import type { ReportOpening } from '@easyesg/contracts';
import { getFormatter, getTranslations } from 'next-intl/server';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';

/**
 * One page of the record of who opened the organization's report (task 246.2; FR-220 behaviour 3, AC-2, AC-3): the
 * officer by name, their organization, the report by its entity and year, and when — newest first. An erased account
 * reads as one that no longer exists, a deleted report as one since deleted; an opening by an organization no longer
 * following stays, since the record is what the organization was promised it would be shown.
 */
export async function ReportOpenings({ openings }: { readonly openings: readonly ReportOpening[] }) {
  const [t, format] = await Promise.all([getTranslations(`${MONITOR_ACCESS_MESSAGES}.openings`), getFormatter()]);

  return (
    <ul className={styles.reads}>
      {openings.map((opening) => (
        <li key={opening.id}>
          {t('entry', {
            person: opening.officer?.displayName ?? t('unknownPerson'),
            monitor: opening.monitorName,
            report:
              opening.report === null
                ? t('reportGone')
                : t('reportName', { entity: opening.report.entityName, year: String(opening.report.fiscalYear) }),
            time: format.dateTime(opening.openedAt, 'stamp'),
          })}
        </li>
      ))}
    </ul>
  );
}
