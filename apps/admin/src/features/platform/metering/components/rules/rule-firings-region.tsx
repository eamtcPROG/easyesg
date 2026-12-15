import type { RuleFiring } from '@easyesg/contracts';
import { COLUMN_ALIGN, DataTable } from '@easyesg/ui';
import { useMemo } from 'react';
import { useTranslations } from 'use-intl';
import { ConfidenceMark } from '../shared/confidence-mark';
import { MetricsRegion } from '../shared/metrics-region';
import { METRICS_MESSAGES } from '../shared/metrics-messages';

/**
 * The artboard's *where the standard is failing them* (task 69.4; §12.5.6's task-69 row (4)): the rules whose findings
 * checks a person asked for raised most in the period, most first, each named by the api — its field and its kind of
 * check, in the reader's language, never its id. In the api's order, which is the ranking.
 */
/** A firing with its place in the ranking — the row's key, since two withdrawn rules share one name. */
type RankedFiring = RuleFiring & { readonly rank: number };

export function RuleFiringsRegion({ firings }: { readonly firings: readonly RuleFiring[] }) {
  const t = useTranslations(`${METRICS_MESSAGES}.rules`);
  const ranked = useMemo(() => firings.map((firing, index): RankedFiring => ({ ...firing, rank: index + 1 })), [firings]);

  const columns = useMemo(
    () => [
      { key: 'rule', header: t('columns.rule'), cell: (row: RankedFiring) => row.name },
      { key: 'firings', header: t('columns.firings'), align: COLUMN_ALIGN.END, cell: (row: RankedFiring) => row.firings },
      {
        key: 'confidence',
        header: t('columns.confidence'),
        cell: (row: RankedFiring) => <ConfidenceMark contributing={row.contributing} lowConfidence={row.lowConfidence} />,
      },
    ],
    [t],
  );

  return (
    <MetricsRegion id="metrics-rules" title={t('title')} lede={t('lede')}>
      {firings.length === 0 ? (
        <p className="t-body text-[var(--text-muted)]">{t('empty')}</p>
      ) : (
        <DataTable caption={t('caption')} columns={columns} rows={ranked} rowKey={(row) => String(row.rank)} />
      )}
    </MetricsRegion>
  );
}
