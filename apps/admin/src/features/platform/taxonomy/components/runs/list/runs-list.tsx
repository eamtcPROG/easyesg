import { REPORT_MIGRATION_STATUS, type MigrationRunSummary } from '@easyesg/contracts';
import { DataTable, TABLE_CAPTION, TextLink } from '@easyesg/ui';
import { Link } from '@tanstack/react-router';
import { useFormatter, useTranslations } from 'use-intl';
import { wholeDate } from '~/shared/whole-date';
import { reportsIn, runIsMoving } from '../../../tools/run-progress';
import { RUNS_MESSAGES } from '../shared/runs-messages';

/**
 * The latest runs, newest first (task 67.7; FR-69): each one's pair — the link to its page — when it started, its
 * determination, how many reports it selected and where it stands: reverted, moving, or done with its failures counted.
 */
export function RunsList({ runs }: { readonly runs: readonly MigrationRunSummary[] }) {
  const t = useTranslations(RUNS_MESSAGES);
  const format = useFormatter();

  return (
    <DataTable
      caption={t('caption')}
      captionAs={TABLE_CAPTION.HEARD}
      rows={runs}
      rowKey={(row) => row.id}
      columns={[
        {
          key: 'pair',
          header: t('columns.pair'),
          cell: (row) => (
            <TextLink asChild>
              <Link to="/taxonomy/runs/$runId" params={{ runId: row.id }}>
                {t('pair', { from: row.from, to: row.to })}
              </Link>
            </TextLink>
          ),
        },
        { key: 'started', header: t('columns.started'), cell: (row) => wholeDate(format.dateTime(new Date(row.requestedAt), 'stamp')) },
        { key: 'determination', header: t('columns.determination'), cell: (row) => t(`determinations.${row.determination}`) },
        { key: 'selected', header: t('columns.selected'), cell: (row) => row.selected },
        {
          key: 'state',
          header: t('columns.state'),
          cell: (row) =>
            row.revertedAt !== null
              ? t('state.reverted')
              : runIsMoving(row)
                ? t('state.moving', { pending: row.pending })
                : t('state.done', { failed: reportsIn(row.tally, REPORT_MIGRATION_STATUS.FAILED) }),
        },
      ]}
    />
  );
}
