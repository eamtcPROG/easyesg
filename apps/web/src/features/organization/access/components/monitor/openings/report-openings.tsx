import type { ReportOpening } from '@easyesg/contracts';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';

/**
 * Whose openings a list holds, which is whether each line has to say it: one organization's page names it once, in its
 * title; the whole record names it on every line. Each value is that line's message.
 */
export const OPENINGS_OF = { ONE_ORGANIZATION: 'entry', EVERY_ORGANIZATION: 'entryOf' } as const;

export type OpeningsOf = (typeof OPENINGS_OF)[keyof typeof OPENINGS_OF];

const strong = (chunks: ReactNode) => <strong className={styles.rowName}>{chunks}</strong>;

/**
 * One page of the record of who opened the organization's report (task 246.2; FR-220 behaviour 3, AC-2, AC-3): the
 * officer by name, the report by its entity and year, and when — newest first. An erased account reads as one that no
 * longer exists, a deleted report as one since deleted; an opening by an organization no longer following stays, since
 * the record is what the organization was promised it would be shown.
 */
export async function ReportOpenings({
  openings,
  of,
}: {
  readonly openings: readonly ReportOpening[];
  readonly of: OpeningsOf;
}) {
  const [t, format] = await Promise.all([getTranslations(`${MONITOR_ACCESS_MESSAGES}.openings`), getFormatter()]);

  return (
    <ul className={styles.rows}>
      {openings.map((opening) => (
        <li key={opening.id} className={`${styles.row} ${styles.rowSplit}`}>
          <span>
            {t.rich(of, {
              strong,
              person: opening.officer?.displayName ?? t('unknownPerson'),
              monitor: opening.monitorName,
              report:
                opening.report === null
                  ? t('reportGone')
                  : t('reportName', { entity: opening.report.entityName, year: String(opening.report.fiscalYear) }),
            })}
          </span>
          <span className={styles.sub}>{format.dateTime(opening.openedAt, 'stamp')}</span>
        </li>
      ))}
    </ul>
  );
}
