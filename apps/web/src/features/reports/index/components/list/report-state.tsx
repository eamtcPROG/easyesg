import { REPORT_STATUS, type ReportStatus } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip, TextLink, type StatusMeaning } from '@easyesg/ui';
import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { calendarDay } from '@/lib/legal-date';
import { reportMigrationRoute } from '@/lib/routes';
import { ReportStanding } from '@/shared/report-standing';
import { REPORTS_MESSAGES } from '../../../shared/reports-messages';
import type { ReportRow } from '../../tools/reports';
import styles from '../shared/reports.module.css';

/**
 * What each status means to the reader (`STATUS_MEANING`; `design_spec.md` §11.5, task 286).
 *
 * `open` is *attention* — a report under way. `ready_to_file` is too: its answers are complete, and the export and the
 * filing are still this reader's to do, so it neither waits on another side nor is done. `filed` is *done*, the end the
 * whole product is for. `locked` is *inactive* for `PeriodsList`'s stated reason: locking is a deliberate act that gives
 * the change history a defensible endpoint, and an alarming colour would tell a reader who did the right thing that they
 * had erred. Two rows share *attention* and are told apart by their labels, which is UX-102 working as intended — colour
 * is never the sole carrier.
 *
 * Exhaustive by `Record`: a fifth status added to the contract fails here rather than rendering a
 * row with no chip.
 */
const MEANING_OF: Record<ReportStatus, StatusMeaning> = {
  [REPORT_STATUS.OPEN]: STATUS_MEANING.ATTENTION,
  [REPORT_STATUS.READY_TO_FILE]: STATUS_MEANING.ATTENTION,
  [REPORT_STATUS.LOCKED]: STATUS_MEANING.INACTIVE,
  [REPORT_STATUS.FILED]: STATUS_MEANING.DONE,
};

/**
 * S-06's state cell. **A filed row says when, and how many files** (task 216; `architecture.md` §12.5.6's task-216 row
 * (2), (3)): its chip names the filed-on date the mark records, worded as S-11's filed mark is, with the count of
 * completed exports beside it. Every other row's chip is its status's word. The count is every member's — a fact of the
 * report, as `exported` is — and the file is not.
 *
 * **A report a breaking migration holds says so beside its chip** (task 67.20; `design_spec.md` S-49's entry points),
 * a link to S-49 — the way to each report when the run's notice reached several, which opens this list.
 *
 * What stands beneath — the completion, or that nothing has been checked — is `ReportStanding`'s, S-05's cell too.
 */
export function ReportState({ row }: { readonly row: ReportRow }) {
  const t = useTranslations(REPORTS_MESSAGES);
  const format = useFormatter();

  return (
    <span className={styles.state}>
      <ReportStanding validation={row.validation}>
        <StatusChip meaning={MEANING_OF[row.status]}>
          {row.filed === null
            ? t(`status.${row.status}`)
            : t('filed.chip', { date: format.dateTime(calendarDay(row.filed.filedOn), 'calendar') })}
        </StatusChip>
        {row.filed === null ? null : (
          <span className={styles.quiet}>{t('filed.files', { count: row.filed.files })}</span>
        )}
        {row.filed === null && row.migrationAwaiting ? (
          <TextLink asChild>
            <Link href={reportMigrationRoute(row.id)} className="t-caption">
              {t('migration.awaiting')}
            </Link>
          </TextLink>
        ) : null}
      </ReportStanding>
    </span>
  );
}
