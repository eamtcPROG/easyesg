import type { FunnelRow } from '@easyesg/contracts';
import { COLUMN_ALIGN, DataTable, TABLE_CAPTION } from '@easyesg/ui';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardTable } from '~/shared/screen-card-table';
import { metricHours } from '../../tools/metric-hours';
import { ConfidenceMark } from '../shared/confidence-mark';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/** The api's name for the funnel's last step, after the modules. */
const REVIEW_STEP = 'review';

/**
 * The artboard's funnel (task 69.3; §12.5.6's task-69 row (2)): each Basic module in the standard's order, then review,
 * with who reached it in the period, who completed it by the period's end, who stopped there, the median time between,
 * and the support requests naming it. **Not paged and not sortable** — its order is the standard's, which is the point.
 */
export function FunnelRegion({ funnel }: { readonly funnel: readonly FunnelRow[] }) {
  const t = useTranslations(`${METRICS_MESSAGES}.funnel`);
  const tMetrics = useTranslations(METRICS_MESSAGES);

  const columns = useMemo(
    () => [
      { key: 'step', header: t('columns.step'), cell: (row: FunnelRow) => (row.step === REVIEW_STEP ? t('review') : row.step) },
      { key: 'reached', header: t('columns.reached'), align: COLUMN_ALIGN.END, cell: (row: FunnelRow) => row.reached },
      { key: 'completed', header: t('columns.completed'), align: COLUMN_ALIGN.END, cell: (row: FunnelRow) => row.completed },
      { key: 'stalled', header: t('columns.stalled'), align: COLUMN_ALIGN.END, cell: (row: FunnelRow) => row.stalled },
      {
        key: 'median',
        header: t('columns.median'),
        align: COLUMN_ALIGN.END,
        cell: (row: FunnelRow) => (row.medianMs === null ? tMetrics('none') : t('hours', { hours: metricHours(row.medianMs) })),
      },
      {
        key: 'tickets',
        header: t('columns.tickets'),
        align: COLUMN_ALIGN.END,
        cell: (row: FunnelRow) => (row.supportTickets === null ? tMetrics('none') : row.supportTickets),
      },
      {
        key: 'confidence',
        header: t('columns.confidence'),
        cell: (row: FunnelRow) => <ConfidenceMark contributing={row.contributing} lowConfidence={row.lowConfidence} />,
      },
    ],
    [t, tMetrics],
  );

  return (
    <ScreenCard id="metrics-funnel" title={t('title')} description={t('lede')}>
      <ScreenCardTable>
        <DataTable
          caption={t('caption')}
          captionAs={TABLE_CAPTION.HEARD}
          columns={columns}
          rows={funnel}
          rowKey={(row) => row.step}
        />
      </ScreenCardTable>
    </ScreenCard>
  );
}
